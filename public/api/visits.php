<?php
/**
 * First-party visit counter for Admin > Visitors.
 *   POST /api/visits.php           -> count one page view (public)
 *   GET  /api/visits.php?year=2027 -> totals (admin)
 *
 * Only daily totals per page are stored: no IP address, user agent, cookie or visitor id.
 * The browser remembers the date of its own last visit and says whether this view is its
 * first of the day, month or year, so the server never has to recognise anyone.
 * All dates are UTC, matching src/components/VisitCounter.tsx.
 */
require __DIR__ . '/_lib.php';
header('Cache-Control: no-store');

/** Distinct paths kept per day; anything beyond is pooled so junk URLs cannot fill the table. */
define('VISITS_MAX_PATHS', 300);
define('VISITS_TOP_PAGES', 10);

function visits_create_table($pdo) {
    $pdo->exec("CREATE TABLE IF NOT EXISTS site_visits (
        day DATE NOT NULL,
        path VARCHAR(150) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
        views INT UNSIGNED NOT NULL DEFAULT 0,
        visits INT UNSIGNED NOT NULL DEFAULT 0,          -- first view of the day
        month_visitors INT UNSIGNED NOT NULL DEFAULT 0,  -- first view of the month
        year_visitors INT UNSIGNED NOT NULL DEFAULT 0,   -- first view of the year
        PRIMARY KEY (day, path)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4");
}

function visits_record($pdo, $path, $flags) {
    $day = gmdate('Y-m-d');
    $known = $pdo->prepare('SELECT COUNT(*) AS total, COALESCE(SUM(path = ?), 0) AS seen FROM site_visits WHERE day = ?');
    $known->execute(array($path, $day));
    $row = $known->fetch();
    if (!intval($row['seen']) && intval($row['total']) >= VISITS_MAX_PATHS) $path = '(other)';

    $st = $pdo->prepare('INSERT INTO site_visits (day, path, views, visits, month_visitors, year_visitors)
        VALUES (?, ?, 1, ?, ?, ?)
        ON DUPLICATE KEY UPDATE views = views + 1, visits = visits + VALUES(visits),
            month_visitors = month_visitors + VALUES(month_visitors), year_visitors = year_visitors + VALUES(year_visitors)');
    $st->execute(array_merge(array($day, $path), $flags));
}

function visits_ints($row, $keys) {
    foreach ($keys as $key) $row[$key] = intval($row[$key]);
    return $row;
}

function visits_report($pdo, $year) {
    $from = sprintf('%04d-01-01', $year);
    $to = sprintf('%04d-12-31', $year);

    $months = $pdo->prepare("SELECT DATE_FORMAT(day, '%Y-%m') AS month, SUM(month_visitors) AS visitors, SUM(visits) AS visits, SUM(views) AS views
        FROM site_visits WHERE day BETWEEN ? AND ? GROUP BY month ORDER BY month DESC");
    $months->execute(array($from, $to));

    $total = $pdo->prepare('SELECT COALESCE(SUM(year_visitors), 0) AS visitors, COALESCE(SUM(visits), 0) AS visits, COALESCE(SUM(views), 0) AS views
        FROM site_visits WHERE day BETWEEN ? AND ?');
    $total->execute(array($from, $to));

    $today = $pdo->prepare('SELECT COALESCE(SUM(visits), 0) AS visitors, COALESCE(SUM(views), 0) AS views FROM site_visits WHERE day = ?');
    $today->execute(array(gmdate('Y-m-d')));

    $pages = $pdo->prepare('SELECT path, SUM(views) AS views FROM site_visits WHERE day BETWEEN ? AND ?
        GROUP BY path ORDER BY views DESC, path LIMIT ' . VISITS_TOP_PAGES);
    $pages->execute(array($from, $to));

    $monthRows = array();
    foreach ($months->fetchAll() as $row) $monthRows[] = visits_ints($row, array('visitors', 'visits', 'views'));
    $pageRows = array();
    foreach ($pages->fetchAll() as $row) $pageRows[] = visits_ints($row, array('views'));

    return array(
        'year'   => $year,
        'years'  => array_map('intval', $pdo->query('SELECT DISTINCT YEAR(day) FROM site_visits ORDER BY 1 DESC')->fetchAll(PDO::FETCH_COLUMN)),
        'since'  => $pdo->query('SELECT MIN(day) FROM site_visits')->fetchColumn() ?: null,
        'today'  => visits_ints($today->fetch(), array('visitors', 'views')),
        'total'  => visits_ints($total->fetch(), array('visitors', 'visits', 'views')),
        'months' => $monthRows,
        'pages'  => $pageRows,
    );
}

$method = method();
try {
    if ($method === 'GET') {
        require_admin();
        $year = isset($_GET['year']) ? intval($_GET['year']) : intval(gmdate('Y'));
        if ($year < 2000 || $year > 2100) send_json(array('error' => 'Invalid year'), 422);
        $pdo = db();
        visits_create_table($pdo);
        send_json(visits_report($pdo, $year));
    }

    if ($method === 'POST') {
        // Browsers always send Origin on a POST: ignore other sites and simple scripts.
        $origin = isset($_SERVER['HTTP_ORIGIN']) ? parse_url($_SERVER['HTTP_ORIGIN'], PHP_URL_HOST) : '';
        $host = isset($_SERVER['HTTP_HOST']) ? parse_url('http://' . $_SERVER['HTTP_HOST'], PHP_URL_HOST) : '';
        if (!$origin || $origin !== $host) send_json(array('error' => 'Forbidden'), 403);

        $agent = isset($_SERVER['HTTP_USER_AGENT']) ? $_SERVER['HTTP_USER_AGENT'] : '';
        if ($agent === '' || preg_match('/bot|crawl|spider|slurp|headless|lighthouse|preview|monitor|curl|wget|python/i', $agent)) {
            send_json(array('ok' => true, 'counted' => false));
        }

        $x = body_json();
        $path = isset($x['path']) && is_string($x['path']) ? $x['path'] : '';
        if (strlen($path) > 1) $path = rtrim($path, '/');
        if (strlen($path) > 150 || !preg_match('~^/[A-Za-z0-9/_.%-]*$~D', $path) || preg_match('~^/admin(/|$)~', $path)) {
            send_json(array('error' => 'Invalid path'), 422);
        }
        $flags = array();
        foreach (array('newDay', 'newMonth', 'newYear') as $key) $flags[] = isset($x[$key]) && $x[$key] === true ? 1 : 0;

        $pdo = db();
        try {
            visits_record($pdo, $path, $flags);
        } catch (PDOException $e) {
            if ($e->getCode() !== '42S02') throw $e; // table missing: first visit ever
            visits_create_table($pdo);
            visits_record($pdo, $path, $flags);
        }
        send_json(array('ok' => true, 'counted' => true));
    }
    send_json(array('error' => 'Method not allowed'), 405);
} catch (Exception $e) {
    error_log('Visits API: ' . $e->getMessage());
    send_json(array('error' => 'Visitor statistics are unavailable'), 503);
}
