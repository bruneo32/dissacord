<?php

/* Set up error logging */
error_reporting(E_ALL);
ini_set('display_errors', 0);
ini_set('log_errors', 1);
ini_set('error_log', $_SERVER['DOCUMENT_ROOT'] . '/error.log');

/* Set default response code to 500, so if there's any errors, the client gets a 500 */
http_response_code(500);

include __DIR__ . '/server.php';
