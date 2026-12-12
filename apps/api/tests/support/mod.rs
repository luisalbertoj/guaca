#![allow(dead_code)]

use laravel::testing::prelude::*;
use serde_json::Value;

pub const PASSWORD: &str = "contraseña-segura";

/// A signed-in device: its bearer token and ids.
pub struct Device {
    pub token: String,
    pub user_id: u64,
    pub device_id: u64,
}

pub async fn register(app: &Application, email: &str, platform: &str) -> Device {
    let response = app
        .post("/api/v1/auth/register")
        .json(json!({
            "name": "Ana",
            "email": email,
            "password": PASSWORD,
            "device_name": "Teléfono de Ana",
            "platform": platform,
        }))
        .await;
    response.assert_created();

    device(&response.json())
}

pub async fn login(app: &Application, email: &str, platform: &str) -> Device {
    let response = app
        .post("/api/v1/auth/login")
        .json(json!({ "email": email, "password": PASSWORD, "device_name": "Navegador", "platform": platform }))
        .await;
    response.assert_ok();

    device(&response.json())
}

fn device(body: &Value) -> Device {
    Device {
        token: body["token"].as_str().expect("a token").to_owned(),
        user_id: body["user"]["id"].as_u64().expect("a user id"),
        device_id: body["device"]["id"].as_u64().expect("a device id"),
    }
}

pub fn sha256_hex(text: &str) -> String {
    use sha2::{Digest, Sha256};

    hex::encode(Sha256::digest(text.as_bytes()))
}
