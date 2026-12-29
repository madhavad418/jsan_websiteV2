<?php
/**
 * Open positions for the public careers pages, read from the RecruitFlow API.
 *   GET /api/website-jobs.php -> { "jobs": [ ... ] }
 *
 * RecruitFlow needs a bearer token. It is read from config.php, which exists only on the
 * server, and is attached here, so it never reaches the browser, the JS bundle or git:
 *
 *   'recruitflow' => array('token' => '...'),
 *
 * Only the fields listed in website_job_out() are passed on, so anything RecruitFlow adds
 * to its response later stays private until it is added here deliberately.
 *
 * Results are cached for five minutes. If RecruitFlow is down, the last good list is served
 * for up to a day; after that the endpoint answers 502 and the page says so.
 */
require __DIR__ . '/_lib.php';

define('WEBSITE_JOBS_URL', 'https://recruitflow-production-c0ca1795.up.railway.app/api/website/jobs');
define('WEBSITE_JOBS_TTL', 300);
define('WEBSITE_JOBS_MAX_STALE', 86400);

function website_jobs_cache_path() {
  return sys_get_temp_dir() . '/jsan-website-jobs-' . md5(__DIR__) . '.json';
}

/** array('fetchedAt' => epoch, 'jobs' => array) or null. */
function website_jobs_read_cache() {
  $raw = @file_get_contents(website_jobs_cache_path());
  $data = $raw === false ? null : json_decode($raw, true);
  return is_array($data) && isset($data['fetchedAt'], $data['jobs']) && is_array($data['jobs']) ? $data : null;
}

function website_job_text($job, $key) {
  return isset($job[$key]) && is_scalar($job[$key]) ? trim((string) $job[$key]) : '';
}

function website_job_out($job) {
  $skills = isset($job['skills']) && is_array($job['skills']) ? $job['skills'] : array();
  return array(
    'id'          => website_job_text($job, 'id'),
    'title'       => website_job_text($job, 'title'),
    'location'    => website_job_text($job, 'location'),
    'openings'    => isset($job['openings']) ? intval($job['openings']) : 0,
    'experience'  => website_job_text($job, 'experience'),
    'skills'      => array_values(array_filter($skills, 'is_string')),
    'summary'     => website_job_text($job, 'summary'),
    'description' => website_job_text($job, 'description'),
    'status'      => website_job_text($job, 'status'),
    'postedAt'    => website_job_text($job, 'postedAt'),
  );
}

function website_jobs_token() {
  $config = cfg();
  return isset($config['recruitflow']['token']) ? (string) $config['recruitflow']['token'] : '';
}

/**
 * The current list, or null on any failure (the reason goes to the PHP error log).
 * The token is read in here rather than passed in: PHP prints arguments in stack traces.
 */
function website_jobs_fetch() {
  $headers = array('Authorization: Bearer ' . website_jobs_token(), 'Accept: application/json');
  $status = 0;
  $error = '';
  // Redirects are never followed, so the token cannot be carried to another host.
  if (function_exists('curl_init')) {
    $ch = curl_init(WEBSITE_JOBS_URL);
    curl_setopt_array($ch, array(
      CURLOPT_RETURNTRANSFER => true,
      CURLOPT_FOLLOWLOCATION => false,
      CURLOPT_TIMEOUT        => 10,
      CURLOPT_CONNECTTIMEOUT => 5,
      CURLOPT_HTTPHEADER     => $headers,
    ));
    $body = curl_exec($ch);
    $status = curl_getinfo($ch, CURLINFO_HTTP_CODE);
    $error = curl_error($ch);
    curl_close($ch);
  } else {
    $context = stream_context_create(array('http' => array(
      'timeout'         => 10,
      'header'          => implode("\r\n", $headers),
      'follow_location' => 0,
      'ignore_errors'   => true,
    )));
    $body = @file_get_contents(WEBSITE_JOBS_URL, false, $context);
    if (isset($http_response_header[0]) && preg_match('#^HTTP/\S+ (\d{3})#', $http_response_header[0], $match)) {
      $status = intval($match[1]);
    }
  }

  $data = $body === false ? null : json_decode($body, true);
  if ($status !== 200 || !is_array($data) || !isset($data['jobs']) || !is_array($data['jobs'])) {
    error_log('website-jobs: RecruitFlow request failed, HTTP ' . $status . ' ' . $error);
    return null;
  }

  $jobs = array();
  foreach ($data['jobs'] as $job) {
    if (!is_array($job)) continue;
    $out = website_job_out($job);
    if ($out['id'] !== '' && $out['title'] !== '') $jobs[] = $out;
  }
  return $jobs;
}

if (method() !== 'GET') send_json(array('error' => 'Method not allowed'), 405);

$cache = website_jobs_read_cache();
// The file's mtime is the last attempt, so an outage is retried once per TTL rather than
// making every visitor wait for a timeout. fetchedAt is the last success.
if ($cache && time() - filemtime(website_jobs_cache_path()) < WEBSITE_JOBS_TTL
    && time() - $cache['fetchedAt'] < WEBSITE_JOBS_MAX_STALE) {
  header('Cache-Control: public, max-age=60');
  send_json(array('jobs' => $cache['jobs']));
}

if (website_jobs_token() === '') {
  error_log("website-jobs: 'recruitflow' token missing from config.php");
  header('Cache-Control: no-store');
  send_json(array('error' => 'Job listings are not configured'), 500);
}

$jobs = website_jobs_fetch();
if ($jobs !== null) {
  @file_put_contents(website_jobs_cache_path(), json_encode(array('fetchedAt' => time(), 'jobs' => $jobs)), LOCK_EX);
  header('Cache-Control: public, max-age=60');
  send_json(array('jobs' => $jobs));
}

if ($cache && time() - $cache['fetchedAt'] < WEBSITE_JOBS_MAX_STALE) {
  @touch(website_jobs_cache_path());
  header('Cache-Control: public, max-age=60');
  send_json(array('jobs' => $cache['jobs']));
}

header('Cache-Control: no-store');
send_json(array('error' => 'Job listings are unavailable'), 502);
