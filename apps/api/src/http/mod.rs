//! HTTP plumbing shared by every handler: error responses, the success
//! envelope, request extractors and input validation.

pub mod error;
pub mod extract;
pub mod response;
pub mod validation;
