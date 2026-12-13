//! Media uploads stored on the local disk (`UPLOAD_DIR`) and served under `/api/v1/media/files`.

use std::path::{Path, PathBuf};

use axum::{extract::multipart::Field, http::StatusCode};
use rand::{Rng, distributions::Alphanumeric};
use serde::Serialize;
use tokio::{fs::File, io::AsyncWriteExt};

use crate::http::error::{AppError, AppResult};

pub const MAX_UPLOAD_BYTES: u64 = 100 * 1024 * 1024;

pub const ALLOWED_MIME_TYPES: &[&str] = &[
    "image/jpeg",
    "image/png",
    "image/webp",
    "image/gif",
    "video/mp4",
    "video/webm",
    "video/quicktime",
    "audio/mpeg",
    "audio/mp4",
    "audio/wav",
    "audio/ogg",
    "audio/webm",
    "application/pdf",
    "text/plain",
    "application/msword",
    "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    "application/vnd.ms-powerpoint",
    "application/vnd.openxmlformats-officedocument.presentationml.presentation",
    "application/vnd.ms-excel",
    "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
];

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct UploadedFile {
    pub url: String,
    pub name: String,
    pub mime_type: String,
    pub size: u64,
}

pub fn is_allowed_mime_type(mime_type: &str) -> bool {
    ALLOWED_MIME_TYPES.contains(&mime_type)
}

/// `<millis>-<random>.<ext>`; the extension is kept only if it is short and alphanumeric.
pub fn stored_file_name(original_name: &str) -> String {
    let extension = Path::new(original_name)
        .extension()
        .and_then(|ext| ext.to_str())
        .map(str::to_ascii_lowercase)
        .filter(|ext| !ext.is_empty() && ext.len() <= 10 && ext.bytes().all(|b| b.is_ascii_alphanumeric()))
        .map(|ext| format!(".{ext}"))
        .unwrap_or_default();
    let random: String = rand::thread_rng().sample_iter(&Alphanumeric).take(8).map(|c| char::from(c).to_ascii_lowercase()).collect();
    format!("{}-{random}{extension}", chrono::Utc::now().timestamp_millis())
}

/// Streams one multipart file field to `dir`, enforcing [`MAX_UPLOAD_BYTES`].
pub async fn save_field(mut field: Field<'_>, dir: &Path, mime_type: String) -> AppResult<UploadedFile> {
    let original_name = field.file_name().unwrap_or("file").to_owned();
    let file_name = stored_file_name(&original_name);
    let path: PathBuf = dir.join(&file_name);
    let mut file = File::create(&path).await.map_err(anyhow::Error::from)?;
    let mut size: u64 = 0;

    let result: AppResult<()> = async {
        while let Some(chunk) = field.chunk().await.map_err(|_| AppError::bad_request("Không đọc được tệp tải lên."))? {
            size += chunk.len() as u64;
            if size > MAX_UPLOAD_BYTES {
                return Err(AppError::new(StatusCode::PAYLOAD_TOO_LARGE, "Tệp vượt quá dung lượng cho phép (100MB)."));
            }
            file.write_all(&chunk).await.map_err(anyhow::Error::from)?;
        }
        file.flush().await.map_err(anyhow::Error::from)?;
        Ok(())
    }
    .await;

    if let Err(error) = result {
        drop(file);
        let _ = tokio::fs::remove_file(&path).await;
        return Err(error);
    }
    Ok(UploadedFile { url: format!("/api/v1/media/files/{file_name}"), name: original_name, mime_type, size })
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn stored_names_keep_safe_extensions_only() {
        assert!(stored_file_name("Cover.PNG").ends_with(".png"));
        assert!(!stored_file_name("notes").contains('.'));
        assert!(!stored_file_name(".bashrc").contains('.'));
        assert!(!stored_file_name("a.p/ng").contains('/'));
        assert!(!stored_file_name("evil.ph p").contains(' '));
    }

    #[test]
    fn only_listed_mime_types_are_allowed() {
        assert!(is_allowed_mime_type("image/png"));
        assert!(!is_allowed_mime_type("text/html"));
        assert!(!is_allowed_mime_type("application/x-msdownload"));
    }
}
