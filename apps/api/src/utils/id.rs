//! Primary key generation (collision-resistant ids, like Prisma's `cuid()`).

pub fn new_id() -> String {
    cuid2::create_id()
}
