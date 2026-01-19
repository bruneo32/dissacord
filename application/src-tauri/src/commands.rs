use image::{codecs::webp::WebPEncoder, imageops::FilterType, GenericImageView, ImageReader};
use reqwest::multipart::{Form, Part};
use reqwest::Client;
use sha2::{Digest, Sha256};
use std::collections::HashMap;
use std::io::Cursor;
use std::net::TcpStream;
use std::time::Duration;

const API_URL: &str = "http://your-server.com/api/";

const STRING_EMPTY: &str = "";
const STRING_EMPTY_LIST: &str = "[]";
const STRING_EMPTY_OBJECT: &str = "{}";

const _8MB: usize = (8 * 1024 * 1024);

fn has_internet() -> bool {
    /* Cloudflare's DNS server: 1.1.1.1 on port 53 is widely available. */
    let addr = "1.1.1.1:53";
    /* Set a short timeout to avoid waiting too long */
    TcpStream::connect_timeout(&addr.parse().unwrap(), Duration::from_secs(1)).is_ok()
}

#[tauri::command]
pub async fn connectivity_status() -> Result<String, String> {
    if !has_internet() {
        return Err("No internet connection".to_string());
    }

    let res = Client::new()
        .get(API_URL.to_string() + "/ping")
        .send()
        .await
        .map_err(|e| e.to_string())?;

    /* /ping returns 204 on success, any other code is an error */
    if res.status() != 204 {
        Err("Server is down".to_string())
    } else {
        Ok(STRING_EMPTY.to_string())
    }
}

#[tauri::command]
pub async fn verify_token(token: String) -> Result<bool, bool> {
    /* Verify parameters */
    if (token.len() == 0) {
        return Err(false);
    }

    let res = Client::new()
        .get(API_URL.to_string() + "/login/" + &token)
        .send()
        .await
        .map_err(|_| false)?;

    let status_code = res.status();
    if status_code == 401 {
        /* Token is not valid, forget the token */
        Ok(true)
    } else if status_code.is_success() {
        Ok(false)
    } else {
        /* Unknown error */
        Err(false)
    }
}

#[tauri::command]
pub async fn user_login(username: String, password: String) -> Result<String, String> {
    /* Verify parameters */
    if (username.len() == 0 || password.len() == 0) {
        return Err("Invalid username or password".to_string());
    }

    /* Make SHA256 from password */
    let mut hasher = Sha256::new();
    hasher.update(password.as_bytes());
    let result = hasher.finalize();
    let password_sha256 = hex::encode(result);

    /* Prepare POST data */
    let mut data = HashMap::new();
    data.insert("username", username);
    data.insert("password", password_sha256);

    /* Wait for the server to respond */
    let res = Client::new()
        .post(API_URL.to_string() + "/login")
        .form(&data)
        .send()
        .await
        .map_err(|e| e.to_string())?;

    /* Check response */
    let status_code = res.status();
    if status_code.is_success() {
        Ok(res.text().await.map_err(|e| e.to_string())?)
    } else {
        let body = res.text().await.map_err(|e| e.to_string())?;
        Err(format!("Error ({}): {}", status_code, body))
    }
}

#[tauri::command]
pub async fn user_signup(username: String, password: String) -> Result<String, String> {
    /* Verify parameters */
    if (username.len() == 0 || password.len() == 0) {
        return Err("Invalid username or password".to_string());
    }

    /* Make SHA256 from password (this is important for various reasons,
     * the server will rehash it with bcrypt) */
    let mut hasher = Sha256::new();
    hasher.update(password.as_bytes());
    let result = hasher.finalize();
    let password_sha256 = hex::encode(result);

    /* Prepare POST data */
    let mut data = HashMap::new();
    data.insert("username", username);
    data.insert("password", password_sha256);

    /* Wait for the server to respond */
    let res = Client::new()
        .post(API_URL.to_string() + "/signup")
        .form(&data)
        .send()
        .await
        .map_err(|e| e.to_string())?;

    /* Check response */
    let status_code = res.status();
    if status_code.is_success() {
        Ok("Successfully registered in database".to_string())
    } else {
        let body = res.text().await.map_err(|e| e.to_string())?;
        Err(format!("Error ({}): {}", status_code, body))
    }
}

#[tauri::command]
pub async fn update_profile_picture(
    image_bytes: Vec<u8>,
    auth_token: String,
) -> Result<String, String> {
    /* == Sanitize image: WebP 512x512 == */

    const MAX_SIZE: u32 = 512;

    /* Resize to max 512x512 and convert at 75% quality */
    let mut img = ImageReader::new(Cursor::new(&image_bytes))
        .with_guessed_format()
        .map_err(|e| format!("Invalid image data: {}", e))?
        .decode()
        .map_err(|e| format!("Failed to decode image: {}", e))?;

    /* Resize to 512x512 (crop-centered if needed) */
    let (mut w, mut h) = img.dimensions();
    if (w > MAX_SIZE || h > MAX_SIZE) {
        /* First, scale so that the smaller side = 512 */
        img = if w < h {
            img.resize(MAX_SIZE, u32::MAX, FilterType::Lanczos3)
        } else {
            img.resize(u32::MAX, MAX_SIZE, FilterType::Lanczos3)
        };

        (w, h) = img.dimensions();
    }

    /* Encode to WebP in-memory */
    let mut webp_buf = Vec::new();
    WebPEncoder::new_lossless(&mut webp_buf)
        .encode(&img.to_rgba8(), w, h, image::ExtendedColorType::Rgba8)
        .map_err(|e| format!("Failed to encode WebP: {}", e))?;

    /* Check size */
    if webp_buf.len() > _8MB {
        return Err(format!(
            "Image too large. Maximum 8MB, received {} MB",
            (webp_buf.len() / 1024 / 1024)
        ));
    }

    /* == Make Request == */

    /* Build multipart form */
    let part = Part::bytes(webp_buf)
        .file_name("picture")
        .mime_str("image/webp")
        .map_err(|e| format!("Invalid MIME: {}", e))?;
    let form = Form::new().part("picture", part);

    /* Send to server */
    let client = Client::new();
    let res = client
        .post(API_URL.to_string() + "/picture")
        .bearer_auth(auth_token)
        .multipart(form)
        .send()
        .await
        .map_err(|e| format!("Request failed: {}", e))?;

    /* Check response */
    let status_code = res.status();
    if status_code.is_success() {
        Ok("Profile picture updated".to_string())
    } else {
        let body = res.text().await.map_err(|e| e.to_string())?;
        Err(format!("Error {}: {}", status_code, body))
    }
}

#[tauri::command]
pub async fn update_status(new_status: String, auth_token: String) -> Result<String, String> {
    /* Prepare POST data */
    let mut data = HashMap::new();
    data.insert("status", new_status);

    /* Send to server */
    let client = Client::new();
    let res = client
        .post(API_URL.to_string() + "/status")
        .bearer_auth(auth_token)
        .form(&data)
        .send()
        .await
        .map_err(|e| format!("Request failed: {}", e))?;

    /* Check response */
    let status_code = res.status();
    if status_code.is_success() {
        Ok("Profile status updated".to_string())
    } else {
        let body = res.text().await.map_err(|e| e.to_string())?;
        Err(format!("Error {}: {}", status_code, body))
    }
}

#[tauri::command]
pub async fn query_users(query: String, auth_token: String) -> Result<String, String> {
    /* Sanitize query to lowercase */
    let query = query.to_lowercase();

    /* Send to server */
    let client = Client::new();
    let res = client
        .get(API_URL.to_string() + "/user-search/" + &query)
        .bearer_auth(auth_token)
        .send()
        .await
        .map_err(|e| format!("Request failed: {}", e))?;

    let status_code = res.status();
    if status_code == 204 {
        /* Empty response */
        Ok(STRING_EMPTY_LIST.to_string())
    } else if status_code.is_success() {
        /* Return JSON text */
        Ok(res.text().await.map_err(|e| e.to_string())?)
    } else {
        /* Error */
        Err(res.text().await.map_err(|e| e.to_string())?)
    }
}

#[tauri::command]
pub async fn get_public_user(username: String, auth_token: String) -> Result<String, String> {
    /* Sanitize username to lowercase */
    let username = username.to_lowercase();

    /* Send to server */
    let client = Client::new();
    let res = client
        .get(API_URL.to_string() + "/public-user/" + &username)
        .bearer_auth(auth_token)
        .send()
        .await
        .map_err(|e| format!("Request failed: {}", e))?;

    let status_code = res.status();
    if status_code == 204 {
        /* Empty response */
        Ok(STRING_EMPTY_OBJECT.to_string())
    } else if status_code.is_success() {
        /* Return JSON text */
        Ok(res.text().await.map_err(|e| e.to_string())?)
    } else {
        /* Error */
        Err(res.text().await.map_err(|e| e.to_string())?)
    }
}

pub fn register_commands<R: tauri::Runtime>(builder: tauri::Builder<R>) -> tauri::Builder<R> {
    return builder.invoke_handler(tauri::generate_handler![
        connectivity_status,
        verify_token,
        user_login,
        user_signup,
        update_profile_picture,
        update_status,
        query_users,
        get_public_user,
    ]);
}

pub fn register_plugins<R: tauri::Runtime>(builder: tauri::Builder<R>) -> tauri::Builder<R> {
    return builder
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_notification::init());
}
