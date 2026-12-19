use axum::extract::State;
use serde_json::{Value, json};
use crate::{app::state::AppState, http::{error::{AppError,AppResult},extract::JsonBody,response::ApiResponse},middleware::auth::CurrentUser};

pub async fn get_all(State(app): State<AppState>,user:CurrentUser)->AppResult<ApiResponse<Value>> {
    let data: Value=sqlx::query_scalar("SELECT COALESCE(jsonb_object_agg(lang,state),'{}'::jsonb) FROM language_progress WHERE user_id=$1")
        .bind(&user.id).fetch_one(&app.db).await?;
    Ok(ApiResponse::ok(data))
}
fn below(s:&str,n:u32)->bool {
    s.parse::<u32>().is_ok_and(|i| i<n && i.to_string()==s)
}
const WORLD_LESSONS: u32 = 66;
// IDs 0..707 are preserved. Each new unit has six core and six extra cards.
const CARD_LIMIT: u32 = 708 + (WORLD_LESSONS - 48) * 12;
fn valid(lang:&str,k:&str,v:&Value)->bool {
    // 24 situational lessons, four skills and four lines of dialogue per language.
    if let Some(rest) = k.strip_prefix("situ-") {
        return v == true && matches!(rest.split('-').collect::<Vec<_>>().as_slice(),
            [lesson, skill, line] if below(lesson, 24) && below(skill, 4) && below(line, 4));
    }
    if lang=="zh" {
        // Account-wide sidebar choices, stored once alongside the Chinese progress.
        if k=="sidebarLanguages" { return v.as_u64().is_some_and(|mask| mask <= 15) }
        if k=="last" {return v.as_str().is_some_and(|s|(s.starts_with("/learn?") || s.starts_with("/hoc?")) && s.len()<=512 && !s.contains('\\'))}
        let parts:Vec<_>=k.split('-').collect();
        return v==true && matches!(&parts[..],[a,b,c] if (*a=="scene" && below(b,7) && below(c,4)) || (below(a,150)&&below(b,5)&&below(c,11)));
    }
    if k=="last" {
        return v.as_str().is_some_and(|s|matches!(s.split(':').collect::<Vec<_>>().as_slice(),[a,b,mode] if below(a,WORLD_LESSONS)&&below(b,6)&&matches!(*mode,"hoc"|"nghe"|"noi"|"doc"|"viet"|"thi")));
    }
    if let Some(id)=k.strip_prefix("score-"){return below(id,WORLD_LESSONS)&&v.as_u64().is_some_and(|i|i<=6)}
    if let Some(id)=k.strip_prefix("save-"){return below(id,CARD_LIMIT)&&v.is_boolean()}
    if let Some(rest)=k.strip_prefix("drill-"){return matches!(rest.split('-').collect::<Vec<_>>().as_slice(),[id,kind] if below(id,WORLD_LESSONS)&&matches!(*kind,"quiz"|"match"|"order"|"read"|"listening"|"reading"))&&v.as_u64().is_some_and(|i|i<=100)}
    matches!(k.split('-').collect::<Vec<_>>().as_slice(),[mode,id] if matches!(*mode,"nghe"|"noi"|"doc"|"viet"|"hoc") && below(id,CARD_LIMIT) && v==true)
}
pub async fn save(State(app): State<AppState>,user:CurrentUser,JsonBody(body):JsonBody)->AppResult<ApiResponse<Value>>{
    if body["account"].as_str()!=Some(user.id.as_str()){return Err(AppError::forbidden("Tài khoản đã thay đổi."))}
    let lang=body["lang"].as_str().unwrap_or("");
    let patch=body["patch"].as_object().ok_or_else(||AppError::bad_request("Thiếu tiến độ."))?;
    if !matches!(lang,"zh"|"ja"|"ko"|"en") || patch.is_empty() || patch.iter().any(|(k,v)|!valid(lang,k,v)){
        return Err(AppError::bad_request("Tiến độ không hợp lệ."));
    }
    let mut tx=app.db.begin().await?;
    sqlx::query("INSERT INTO language_progress (user_id,lang) VALUES ($1,$2) ON CONFLICT DO NOTHING")
        .bind(&user.id).bind(lang).execute(&mut *tx).await?;
    let mut data:Value=sqlx::query_scalar("SELECT state FROM language_progress WHERE user_id=$1 AND lang=$2 FOR UPDATE")
        .bind(&user.id).bind(lang).fetch_one(&mut *tx).await?;
    for (k,v) in patch{
        if (k.starts_with("score-")||k.starts_with("drill-")) && data[k].as_u64()>v.as_u64(){continue}
        if body["import"]==true && !data[k].is_null(){continue}
        data[k]=v.clone();
    }
    sqlx::query("UPDATE language_progress SET state=$3,updated_at=now() WHERE user_id=$1 AND lang=$2")
        .bind(&user.id).bind(lang).bind(data).execute(&mut *tx).await?;
    tx.commit().await?;
    Ok(ApiResponse::ok(json!({"saved":true})))
}
