<?php

/* Load composer dependencies */
require 'vendor/autoload.php';

use Dotenv\Dotenv;
use Firebase\JWT\JWT;
use Firebase\JWT\Key;
use Slim\Factory\AppFactory;

/* Load environment variables */

$dotenv = Dotenv::createImmutable(__DIR__);
$dotenv->load();

/* Create DB connection */
$conn = mysqli_connect(
    $_ENV["DB_HOST"],
    $_ENV["DB_USER"],
    $_ENV["DB_PASS"],
    $_ENV["DB_DATABASE"],
    intval($_ENV["DB_PORT"])
);
if (!$conn) {
    /* Print error to server log */
    error_log("DB Connection failed: " . mysqli_connect_error());
    exit;
}

/* JWT functions */
define("JWT_ALG", "HS256");

function createJWT($payload, $expires_after)
{
    $t = time();
    return JWT::encode(
        [
            "iss" => $_SERVER["SERVER_NAME"],
            "exp" => $t + $expires_after,
            "iat" => $t,
            ...$payload
        ],
        $_ENV["JWT_SECRET"],
        constant("JWT_ALG")
    );
}

function verifyJWT($token)
{
    try {
        return JWT::decode(
            $token,
            new Key(
                $_ENV["JWT_SECRET"],
                constant("JWT_ALG")
            )
        );
    } catch (Exception $e) {
        /* If malformed token, return false */
        return false;
    }
}

/**
 * Get header Authorization
 */
function getAuthorizationHeader()
{
    $headers = null;
    if (isset($_SERVER['Authorization'])) {
        $headers = trim($_SERVER["Authorization"]);
    } else if (isset($_SERVER['HTTP_AUTHORIZATION'])) { //Nginx or fast CGI
        $headers = trim($_SERVER["HTTP_AUTHORIZATION"]);
    } elseif (function_exists('apache_request_headers')) {
        $requestHeaders = apache_request_headers();
        // Server-side fix for bug in old Android versions (a nice side-effect of this fix means we don't care about capitalization for Authorization)
        $requestHeaders = array_combine(array_map('ucwords', array_keys($requestHeaders)), array_values($requestHeaders));
        //print_r($requestHeaders);
        if (isset($requestHeaders['Authorization'])) {
            $headers = trim($requestHeaders['Authorization']);
        }
    }
    return $headers;
}

/**
 * get access token from header
 */
function getBearerToken()
{
    $headers = getAuthorizationHeader();
    if (!empty($headers)) {
        if (preg_match('/Bearer\s(\S+)/', $headers, $matches)) {
            return $matches[1];
        }
    }
    return null;
}

/* Create router */
$app = AppFactory::create();

$app->addBodyParsingMiddleware();
$app->addRoutingMiddleware();
$app->addErrorMiddleware(true, true, true);

$app->get('/ping', function ($request, $response, $args) {
    /* Return 204 if service is up, if error it could be 200, so watch it! */
    return $response->withStatus(204);
});

/* GET /login
 * Just verify the JWT and tell if has to login or not
 */
$app->get('/login/{token}', function ($request, $response, $args) {
    $token = $args["token"];
    if (empty($token)) {
        return $response->withStatus(400);
    }

    if (!verifyJWT($token)) {
        /* Error 401, means delete your token because it's not valid anymore */
        return $response->withStatus(401);
    }

    return $response->withStatus(200);
});

/* POST /login
 * Login username and password to return the JWT
 */
$app->post('/login', function ($request, $response) {
    global $conn;

    $_POST  = $request->getParsedBody();
    $username = $_POST["username"];
    $password = $_POST["password"];

    if (empty($username) || empty($password)) {
        /* Return error 400 */
        $response->getBody()->write("Missing username or password in request");
        return $response->withStatus(400);
    }

    /* Get user data */
    $sql = mysqli_prepare($conn, "SELECT id, name, pass FROM users WHERE LOWER(name) = LOWER(?) LIMIT 1");
    if (!$sql) {
        $response->getBody()->write("Stmt prepare failed");
        return $response->withStatus(500);
    }
    mysqli_stmt_bind_param($sql, "s", $username);
    if (!mysqli_stmt_execute($sql)) {
        error_log("Error: " . $sql . "<br>" . mysqli_error($conn));
        $response->getBody()->write("Could not check if username exists");
        return $response->withStatus(500);
    }

    $sql_res = mysqli_stmt_get_result($sql);
    if (!$sql_res || mysqli_num_rows($sql_res) == 0) {
        /* Same generic message to avoid user enumeration */
        /* https://medium.com/@leilaalvess/what-is-user-enumeration-c7d5a56eeba0 */
        $response->getBody()->write("User or password incorrect");
        return $response->withStatus(401);
    }
    /* Get user data */
    $user = mysqli_fetch_assoc($sql_res);

    if (!password_verify($password, $user["pass"])) {
        /* Same generic message to avoid user enumeration */
        /* https://medium.com/@leilaalvess/what-is-user-enumeration-c7d5a56eeba0 */
        $response->getBody()->write("User or password incorrect");
        return $response->withStatus(401);
    }

    /* Create JWT that expires after 64 days */
    $jwt = createJWT([
        "id" => $user["id"],
        "username" => $username
    ], 5529600);

    $response->getBody()->write($jwt);
    return $response
        ->withHeader('Content-Type', 'application/json')
        ->withStatus(200);
});

$app->post('/signup', function ($request, $response) {
    global $conn;

    $_POST  = $request->getParsedBody();
    $username = $_POST["username"];
    $password = $_POST["password"];

    if (empty($username) || empty($password) || strlen($password) < 8) {
        /* Return error 400 */
        $response->getBody()->write("Missing username or password in request");
        return $response->withStatus(400);
    }

    /* Check if username already exists */
    $sql = mysqli_prepare($conn, "SELECT id FROM users WHERE LOWER(name) = LOWER(?) LIMIT 1");
    if (!$sql) {
        $response->getBody()->write("Stmt prepare failed");
        return $response->withStatus(500);
    }
    mysqli_stmt_bind_param($sql, "s", $username);
    if (mysqli_stmt_execute($sql)) {
        $sql_res = mysqli_stmt_get_result($sql);
        if (!$sql_res || mysqli_num_rows($sql_res) > 0) {
            $response->getBody()->write("User already exists");
            return $response->withStatus(409);
        }
    } else {
        error_log("Error: " . $sql . "<br>" . mysqli_error($conn));
        $response->getBody()->write("Could not check if username exists");
        return $response->withStatus(500);
    }
    mysqli_stmt_close($sql);

    /* Hash password (again) */
    $CPASS = password_hash($password, PASSWORD_BCRYPT, ["cost" => 12]);
    if ($CPASS === false) {
        $response->getBody()->write("Hashing failed");
        return $response->withStatus(500);
    }

    $sql = mysqli_prepare($conn, "INSERT INTO users (name, pass) VALUES (?, ?)");
    if (!$sql) {
        $response->getBody()->write("Stmt prepare failed (2)");
        return $response->withStatus(500);
    }
    mysqli_stmt_bind_param($sql, "ss", $username, $CPASS);

    /* Execute query */
    $sql_res = mysqli_stmt_execute($sql);
    mysqli_stmt_close($sql);

    /* Fill reponse */
    if ($sql_res) {
        /* Return 200 OK */
        return $response->withStatus(200);
    } else {
        error_log("Error: " . $sql . "<br>" . mysqli_error($conn));
        $response->getBody()->write("Error inserting user into the DB");
        return $response->withStatus(500);
    }
});

/* GET /picture/{username}
 * Serve picture of a username
 */
$app->get('/picture/{username}', function ($request, $response, $args) {
    global $conn;

    $username = trim($args["username"] ?? '');
    if (empty($username)) {
        return $response->withStatus(400);
    }

    $sql = mysqli_prepare($conn, "SELECT picture FROM users WHERE name = LOWER(?) LIMIT 1");
    if (!$sql) {
        $response->getBody()->write("Stmt prepare failed");
        return $response->withStatus(500);
    }

    mysqli_stmt_bind_param($sql, "s", $username);
    mysqli_stmt_execute($sql);

    /* Buffer the result and check row count */
    mysqli_stmt_bind_result($sql, $picture);
    mysqli_stmt_fetch($sql);
    mysqli_stmt_close($sql);

    if (!$picture) {
        /* User has no picture (or does not exists) */
        return $response->withStatus(404);
    }

    /* Check cached content */
    $etag = '"' . md5($picture) . '"';
    $ifNoneMatch = $request->getHeaderLine('If-None-Match');

    if ($ifNoneMatch === $etag) {
        /* Still fresh -> 304, no body */
        return $response
            ->withHeader('ETag', $etag)
            ->withStatus(304);
    }

    /* Serve the picture using cache control */
    $response->getBody()->write($picture);
    return $response
        ->withHeader('Content-Type', 'image/webp')
        ->withHeader('Cache-Control', 'public, max-age=3600, s-max-age=1800')
        ->withHeader('ETag', $etag)
        ->withStatus(200);
});

/* POST /picture
 * Change the authenticated user's picture.
 * Expects: Authorization: Bearer <jwt>
 *          multipart/form-data with "picture" file
 */
$app->post('/picture', function ($request, $response) {
    global $conn;

    /* Extract Bearer token */
    $token = getBearerToken();
    if (!$token) {
        $response->getBody()->write("Missing Authorization header");
        return $response->withStatus(401);
    }

    /* Verify JWT */
    $data = verifyJWT($token);
    if (!$data || empty($data->id)) {
        $response->getBody()->write("Invalid Authorization header");
        return $response->withStatus(401);
    }
    $userId = intval($data->id);


    /* Get uploaded file */
    $files = $request->getUploadedFiles();
    if (empty($files['picture'])) {
        $response->getBody()->write("No file uploaded under 'picture'");
        return $response->withStatus(400);
    }
    $pic = $files['picture'];

    /* Check for upload errors */
    if ($pic->getError() !== UPLOAD_ERR_OK) {
        $response->getBody()->write("Upload error code: " . $pic->getError());
        return $response->withStatus(400);
    }

    /* Optionally validate MIME type & size */
    $mime = $pic->getClientMediaType();
    if (!in_array($mime, ['image/webp'])) {
        $response->getBody()->write("Unsupported image type: $mime");
        return $response->withStatus(415);
    }
    if ($pic->getSize() > (8 * 1024 * 1024)) { /* 8MB */
        $response->getBody()->write("File too large");
        return $response->withStatus(413);
    }

    /* Read the image bytes */
    $stream = $pic->getStream();
    $imageData = $stream->getContents();

    /* Update the DB */
    $sql = mysqli_prepare($conn, "UPDATE users SET picture = ? WHERE id = ?");
    if (!$sql) {
        $response->getBody()->write("Stmt prepare failed");
        return $response->withStatus(500);
    }
    mysqli_stmt_bind_param($sql, "si", $imageData, $userId);
    if (!mysqli_stmt_execute($sql)) {
        $response->getBody()->write("Error updating picture");
        return $response->withStatus(500);
    }
    mysqli_stmt_close($sql);

    /* Return success */
    return $response->withStatus(204);
});

/* POST /status
 * Change the authenticated user's status
 * Expects: Authorization: Bearer <jwt>
 */
$app->post('/status', function ($request, $response) {
    global $conn;

    /* Extract new status */
    $_POST  = $request->getParsedBody();
    $new_status = $_POST["status"];
    if (empty($new_status)) {
        $response->getBody()->write("Missing status");
        return $response->withStatus(400);
    }

    /* Extract Bearer token */
    $token = getBearerToken();
    if (!$token) {
        $response->getBody()->write("Missing Authorization header");
        return $response->withStatus(401);
    }

    /* Verify JWT */
    $data = verifyJWT($token);
    if (!$data || empty($data->id)) {
        $response->getBody()->write("Invalid Authorization header");
        return $response->withStatus(401);
    }
    $userId = intval($data->id);

    /* Update the DB */
    $sql = mysqli_prepare($conn, "UPDATE users SET status = ? WHERE id = ?");
    if (!$sql) {
        $response->getBody()->write("Stmt prepare failed");
        return $response->withStatus(500);
    }
    mysqli_stmt_bind_param($sql, "si", $new_status, $userId);
    if (!mysqli_stmt_execute($sql)) {
        $response->getBody()->write("Error updating status");
        return $response->withStatus(500);
    }
    mysqli_stmt_close($sql);

    /* Return success */
    return $response->withStatus(204);
});

$app->get('/user-search/{query}', function ($request, $response, $args) {
    global $conn;

    /* Extract Bearer token */
    $token = getBearerToken();
    if (!$token) {
        $response->getBody()->write("Missing Authorization header");
        return $response->withStatus(401);
    }

    /* Verify JWT */
    $data = verifyJWT($token);
    if (!$data || empty($data->id)) {
        $response->getBody()->write("Invalid Authorization header");
        return $response->withStatus(401);
    }

    /* Extract query */
    $username = trim($args["query"] ?? '');
    if (empty($username)) {
        return $response->withStatus(400);
    }

    $sql = mysqli_prepare($conn, "SELECT id, name, status FROM users WHERE name LIKE LOWER(?) LIMIT 5");
    if (!$sql) {
        $response->getBody()->write("Stmt prepare failed");
        return $response->withStatus(500);
    }

    $searchParam = '%' . $username . '%';
    mysqli_stmt_bind_param($sql, "s", $searchParam);
    mysqli_stmt_execute($sql);

    $sql_res = mysqli_stmt_get_result($sql);
    if (!$sql_res || mysqli_num_rows($sql_res) == 0) {
        /* Empty response */
        return $response->withStatus(204);
    }

    /* Return JSON containing the results */
    $response->getBody()->write(json_encode(mysqli_fetch_all($sql_res, MYSQLI_ASSOC)));
    return $response->withStatus(200);
});

$app->get('/public-user/{username}', function ($request, $response, $args) {
    global $conn;

    /* Extract Bearer token */
    $token = getBearerToken();
    if (!$token) {
        $response->getBody()->write("Missing Authorization header");
        return $response->withStatus(401);
    }

    /* Verify JWT */
    $data = verifyJWT($token);
    if (!$data || empty($data->id)) {
        $response->getBody()->write("Invalid Authorization header");
        return $response->withStatus(401);
    }

    /* Extract username */
    $username = trim($args["username"] ?? '');
    if (empty($username)) {
        return $response->withStatus(400);
    }

    $sql = mysqli_prepare($conn, "SELECT id, name, status FROM users WHERE name = LOWER(?) LIMIT 1");
    if (!$sql) {
        $response->getBody()->write("Stmt prepare failed");
        return $response->withStatus(500);
    }

    mysqli_stmt_bind_param($sql, "s", $username);
    mysqli_stmt_execute($sql);

    $sql_res = mysqli_stmt_get_result($sql);
    if (!$sql_res || mysqli_num_rows($sql_res) == 0) {
        /* Empty response */
        return $response->withStatus(204);
    }

    /* Return JSON containing the results */
    $response->getBody()->write(json_encode(mysqli_fetch_assoc($sql_res)));
    return $response->withStatus(200);
});

$app->run();
