//! Static seed data. The two large vocabulary decks live in `data/*.json`.

/// Starter deck: (simplified, pinyin, meaning, part of speech). The first 40 are HSK 1.
pub const STARTER_VOCABULARY: &[(&str, &str, &str, &str)] = &[
    ("你好", "nǐ hǎo", "Xin chào", "Cụm từ"),
    ("谢谢", "xièxie", "Cảm ơn", "Động từ"),
    ("再见", "zàijiàn", "Tạm biệt", "Động từ"),
    ("请", "qǐng", "Mời; vui lòng", "Động từ"),
    ("对不起", "duìbuqǐ", "Xin lỗi", "Cụm từ"),
    ("没关系", "méi guānxi", "Không sao", "Cụm từ"),
    ("是", "shì", "Là; đúng", "Động từ"),
    ("不", "bù", "Không", "Phó từ"),
    ("也", "yě", "Cũng", "Phó từ"),
    ("很", "hěn", "Rất", "Phó từ"),
    ("我", "wǒ", "Tôi; mình", "Đại từ"),
    ("你", "nǐ", "Bạn", "Đại từ"),
    ("他", "tā", "Anh ấy", "Đại từ"),
    ("她", "tā", "Cô ấy", "Đại từ"),
    ("我们", "wǒmen", "Chúng tôi; chúng ta", "Đại từ"),
    ("什么", "shénme", "Cái gì", "Đại từ"),
    ("谁", "shéi", "Ai", "Đại từ"),
    ("哪儿", "nǎr", "Ở đâu", "Đại từ"),
    ("名字", "míngzi", "Tên", "Danh từ"),
    ("叫", "jiào", "Tên là; gọi", "Động từ"),
    ("学生", "xuésheng", "Học sinh; sinh viên", "Danh từ"),
    ("老师", "lǎoshī", "Giáo viên", "Danh từ"),
    ("朋友", "péngyou", "Bạn bè", "Danh từ"),
    ("家", "jiā", "Nhà; gia đình", "Danh từ"),
    ("学校", "xuéxiào", "Trường học", "Danh từ"),
    ("中国", "Zhōngguó", "Trung Quốc", "Danh từ riêng"),
    ("中文", "Zhōngwén", "Tiếng Trung", "Danh từ"),
    ("学习", "xuéxí", "Học tập", "Động từ"),
    ("喜欢", "xǐhuan", "Thích", "Động từ"),
    ("吃", "chī", "Ăn", "Động từ"),
    ("喝", "hē", "Uống", "Động từ"),
    ("看", "kàn", "Xem; đọc", "Động từ"),
    ("听", "tīng", "Nghe", "Động từ"),
    ("说", "shuō", "Nói", "Động từ"),
    ("读", "dú", "Đọc", "Động từ"),
    ("写", "xiě", "Viết", "Động từ"),
    ("买", "mǎi", "Mua", "Động từ"),
    ("去", "qù", "Đi", "Động từ"),
    ("来", "lái", "Đến", "Động từ"),
    ("想", "xiǎng", "Muốn; nghĩ", "Động từ"),
    ("今天", "jīntiān", "Hôm nay", "Danh từ"),
    ("明天", "míngtiān", "Ngày mai", "Danh từ"),
    ("昨天", "zuótiān", "Hôm qua", "Danh từ"),
    ("现在", "xiànzài", "Bây giờ", "Danh từ"),
    ("早上", "zǎoshang", "Buổi sáng", "Danh từ"),
    ("晚上", "wǎnshang", "Buổi tối", "Danh từ"),
    ("时间", "shíjiān", "Thời gian", "Danh từ"),
    ("多少", "duōshao", "Bao nhiêu", "Đại từ"),
    ("一点儿", "yìdiǎnr", "Một chút", "Số lượng từ"),
    ("喜欢", "xǐhuan", "Thích", "Động từ"),
    ("工作", "gōngzuò", "Công việc; làm việc", "Động từ"),
    ("公司", "gōngsī", "Công ty", "Danh từ"),
    ("北京", "Běijīng", "Bắc Kinh", "Danh từ riêng"),
    ("天气", "tiānqì", "Thời tiết", "Danh từ"),
    ("下雨", "xiàyǔ", "Mưa", "Động từ"),
    ("因为", "yīnwèi", "Bởi vì", "Liên từ"),
    ("所以", "suǒyǐ", "Cho nên", "Liên từ"),
    ("但是", "dànshì", "Nhưng", "Liên từ"),
    ("已经", "yǐjīng", "Đã", "Phó từ"),
    ("一起", "yìqǐ", "Cùng nhau", "Phó từ"),
];

/// (simplified, pinyin, meaning, part of speech, HSK level)
pub type VocabularyRow = (String, String, String, String, String);

pub fn expansion_vocabulary() -> Vec<VocabularyRow> {
    serde_json::from_str(include_str!("../../data/vocabulary-expansion.json")).expect("valid vocabulary-expansion.json")
}

pub fn advanced_vocabulary() -> Vec<VocabularyRow> {
    serde_json::from_str(include_str!("../../data/vocabulary-hsk-advanced.json")).expect("valid vocabulary-hsk-advanced.json")
}

pub const PERMISSIONS: &[&str] = &["course.read", "course.manage", "user.manage", "content.manage", "analytics.read"];

/// (glyph, Vietnamese name, meaning, strokes, frequency)
pub const RADICALS: &[(&str, &str, &str, i32, i32)] = &[
    ("亻", "Nhân đứng", "Người", 2, 90),
    ("氵", "Tam điểm thủy", "Nước", 3, 85),
    ("口", "Khẩu", "Miệng", 3, 80),
    ("女", "Nữ", "Phụ nữ", 3, 68),
    ("木", "Mộc", "Cây", 4, 65),
    ("日", "Nhật", "Mặt trời", 4, 62),
    ("心", "Tâm", "Tim; tâm trí", 4, 58),
    ("讠", "Ngôn", "Lời nói", 2, 55),
    ("宀", "Miên", "Mái nhà", 3, 52),
    ("手", "Thủ", "Tay", 4, 50),
];

/// (glyph, pinyin, meaning, strokes, HSK level, index into RADICALS)
pub const CHARACTERS: &[(&str, &str, &str, i32, &str, usize)] = &[
    ("你", "nǐ", "Bạn", 7, "HSK 1", 0),
    ("好", "hǎo", "Tốt", 6, "HSK 1", 3),
    ("学", "xué", "Học", 8, "HSK 1", 8),
    ("校", "xiào", "Trường", 10, "HSK 1", 4),
    ("中", "zhōng", "Giữa; Trung", 4, "HSK 1", 2),
    ("国", "guó", "Nước; quốc gia", 8, "HSK 1", 8),
    ("我", "wǒ", "Tôi", 7, "HSK 1", 9),
    ("吃", "chī", "Ăn", 6, "HSK 1", 2),
    ("喝", "hē", "Uống", 12, "HSK 1", 1),
    ("水", "shuǐ", "Nước", 4, "HSK 1", 1),
    ("家", "jiā", "Nhà", 10, "HSK 1", 8),
    ("天", "tiān", "Trời; ngày", 4, "HSK 1", 5),
    ("气", "qì", "Khí; không khí", 4, "HSK 1", 5),
    ("雨", "yǔ", "Mưa", 8, "HSK 2", 1),
    ("工", "gōng", "Công việc", 3, "HSK 2", 4),
    ("作", "zuò", "Làm", 7, "HSK 2", 4),
    ("朋", "péng", "Bạn", 8, "HSK 1", 2),
    ("友", "yǒu", "Bạn", 4, "HSK 1", 0),
    ("早", "zǎo", "Sớm", 6, "HSK 1", 5),
    ("晚", "wǎn", "Tối; muộn", 11, "HSK 1", 5),
];

pub struct GrammarRow {
    pub pattern: &'static str,
    pub meaning_vi: &'static str,
    pub explanation: &'static str,
    pub example_cn: &'static str,
    pub example_py: &'static str,
    pub example_vi: &'static str,
    pub common_mistake: Option<&'static str>,
    pub hsk_level: &'static str,
}

macro_rules! grammar {
    ($($pattern:literal, $meaning:literal, $explanation:literal, $cn:literal, $py:literal, $vi:literal, $mistake:expr, $level:literal;)+) => {
        &[$(GrammarRow {
            pattern: $pattern, meaning_vi: $meaning, explanation: $explanation, example_cn: $cn,
            example_py: $py, example_vi: $vi, common_mistake: $mistake, hsk_level: $level,
        }),+]
    };
}

pub const GRAMMAR: &[GrammarRow] = grammar! {
    "是...的", "Nhấn mạnh thông tin đã xảy ra", "Dùng 是...的 để nhấn mạnh thời gian, địa điểm hoặc cách thức.", "我是坐飞机来的。", "Wǒ shì zuò fēijī lái de.", "Tôi đến bằng máy bay.", Some("Bỏ 的 khi muốn nói sự việc đang diễn ra."), "HSK 2";
    "因为...所以...", "Bởi vì... nên...", "Liên kết nguyên nhân và kết quả trong một câu.", "因为今天下雨，所以我不去学校。", "Yīnwèi jīntiān xiàyǔ, suǒyǐ wǒ bù qù xuéxiào.", "Bởi vì hôm nay trời mưa nên tôi không đi học.", Some("Không đảo vị trí hai vế."), "HSK 2";
    "一边...一边...", "Vừa... vừa...", "Diễn tả hai hành động cùng diễn ra.", "我一边听音乐，一边学习。", "Wǒ yìbiān tīng yīnyuè, yìbiān xuéxí.", "Tôi vừa nghe nhạc vừa học.", None, "HSK 2";
    "把 + O + V", "Đưa tân ngữ lên trước", "Nhấn mạnh cách xử lý một đối tượng.", "请把书放在桌子上。", "Qǐng bǎ shū fàng zài zhuōzi shàng.", "Hãy đặt sách lên bàn.", Some("Sau động từ thường cần bổ ngữ."), "HSK 3";
    "越来越...", "Càng ngày càng...", "Diễn tả mức độ thay đổi theo thời gian.", "天气越来越冷了。", "Tiānqì yuèláiyuè lěng le.", "Thời tiết càng ngày càng lạnh.", None, "HSK 3";
    "除了...以外...", "Ngoài... ra...", "Bổ sung một đối tượng hoặc phạm vi.", "除了中文以外，我还学习英语。", "Chúle Zhōngwén yǐwài, wǒ hái xuéxí Yīngyǔ.", "Ngoài tiếng Trung, tôi còn học tiếng Anh.", None, "HSK 3";
    "如果...就...", "Nếu... thì...", "Diễn tả điều kiện và kết quả.", "如果你有时间，就来我家吧。", "Rúguǒ nǐ yǒu shíjiān, jiù lái wǒ jiā ba.", "Nếu bạn có thời gian thì đến nhà tôi nhé.", None, "HSK 2";
    "虽然...但是...", "Mặc dù... nhưng...", "Diễn tả quan hệ nhượng bộ.", "虽然很累，但是我还要学习。", "Suīrán hěn lèi, dànshì wǒ hái yào xuéxí.", "Mặc dù rất mệt nhưng tôi vẫn phải học.", None, "HSK 3";
    "除了...还...", "Ngoài... còn...", "Bổ sung thông tin ngang hàng.", "他除了会说中文，还会说英文。", "Tā chúle huì shuō Zhōngwén, hái huì shuō Yīngwén.", "Ngoài nói tiếng Trung, anh ấy còn nói tiếng Anh.", None, "HSK 3";
    "V + 过", "Đã từng", "Diễn tả trải nghiệm trong quá khứ.", "我去过北京。", "Wǒ qùguo Běijīng.", "Tôi đã từng đi Bắc Kinh.", Some("Không dùng cùng 了 cho cùng một động từ."), "HSK 2";
};

pub struct CourseSpec {
    pub slug: &'static str,
    pub title: &'static str,
    pub subtitle: &'static str,
    pub description: &'static str,
    /// Index into the HSK levels (0 = HSK 1).
    pub level: usize,
    /// Index into the categories (0 = foundation, 1 = exam-prep).
    pub category: usize,
    pub color: &'static str,
    pub duration_hours: i32,
    /// (slug, title, summary)
    pub lessons: [(&'static str, &'static str, &'static str); 3],
}

pub const COURSES: &[CourseSpec] = &[
    CourseSpec {
        slug: "chinese-foundation",
        title: "Nền tảng tiếng Trung",
        subtitle: "Nền tảng giao tiếp cho người mới bắt đầu",
        description: "Xây dựng nền móng phát âm, pinyin và những mẫu câu đầu tiên để bạn tự tin bắt đầu hành trình tiếng Trung.",
        level: 0,
        category: 0,
        color: "#E53935",
        duration_hours: 18,
        lessons: [
            ("01", "Làm quen với tiếng Trung", "Pinyin, thanh điệu và cách chào hỏi"),
            ("02", "Giới thiệu bản thân", "Tên, quốc tịch và nghề nghiệp"),
            ("03", "Gia đình và bạn bè", "Mô tả những người thân yêu"),
        ],
    },
    CourseSpec {
        slug: "hsk-1-core",
        title: "HSK 1 · Nền tảng",
        subtitle: "150 từ vựng và cấu trúc thiết yếu",
        description: "Lộ trình HSK 1 có hướng dẫn, luyện tập theo bốn kỹ năng và ôn tập SRS mỗi ngày.",
        level: 0,
        category: 1,
        color: "#F97316",
        duration_hours: 24,
        lessons: [
            ("01", "Chào hỏi mỗi ngày", "Hội thoại cơ bản trong đời sống"),
            ("02", "Thời gian và lịch trình", "Nói về ngày, giờ và hoạt động"),
            ("03", "Mua sắm đơn giản", "Hỏi giá và lựa chọn sản phẩm"),
        ],
    },
    CourseSpec {
        slug: "hsk-2-conversation",
        title: "HSK 2 · Giao tiếp",
        subtitle: "Nói tự nhiên trong 12 tình huống",
        description: "Mở rộng vốn từ và phản xạ giao tiếp với các đoạn hội thoại thực tế, tốc độ vừa phải.",
        level: 1,
        category: 1,
        color: "#8B5CF6",
        duration_hours: 30,
        lessons: [
            ("01", "Một ngày của tôi", "Kể về thói quen và lịch trình"),
            ("02", "Thời tiết hôm nay", "Mô tả thời tiết và kế hoạch"),
            ("03", "Cuối tuần cùng bạn bè", "Đề xuất và phản hồi lời mời"),
        ],
    },
    CourseSpec {
        slug: "hsk-3-real-life",
        title: "HSK 3 · Đời sống thực tế",
        subtitle: "Mở rộng phản xạ trong các tình huống thường ngày",
        description: "Luyện từ vựng HSK 3 qua công việc, sức khỏe, du lịch và các cuộc trò chuyện tự nhiên.",
        level: 2,
        category: 1,
        color: "#2F9E73",
        duration_hours: 36,
        lessons: [
            ("01", "Công việc và kế hoạch", "Nói về nhiệm vụ, mục tiêu và thói quen"),
            ("02", "Sức khỏe và dịch vụ", "Mô tả triệu chứng và nhờ giúp đỡ"),
            ("03", "Du lịch và trải nghiệm", "Kể lại chuyến đi và điều đã học"),
        ],
    },
    CourseSpec {
        slug: "hsk-4-reading",
        title: "HSK 4 · Đọc hiểu",
        subtitle: "Đọc văn bản dài hơn và diễn đạt chính xác",
        description: "Củng cố vốn từ HSK 4, luyện liên kết ý và phản hồi trong các chủ đề học tập, xã hội.",
        level: 3,
        category: 1,
        color: "#D97706",
        duration_hours: 42,
        lessons: [
            ("01", "Ý kiến và lập luận", "Trình bày quan điểm có lý do"),
            ("02", "Môi trường và xã hội", "Đọc thông tin và tìm ý chính"),
            ("03", "Học tập và áp lực", "Trao đổi giải pháp và kinh nghiệm"),
        ],
    },
    CourseSpec {
        slug: "hsk-5-academic",
        title: "HSK 5 · Học thuật ứng dụng",
        subtitle: "Từ vựng học thuật trong bối cảnh thực tế",
        description: "Luyện đọc, nghe và viết với các chủ đề văn hóa, công việc, nghiên cứu và phát triển cá nhân.",
        level: 4,
        category: 1,
        color: "#4F46E5",
        duration_hours: 48,
        lessons: [
            ("01", "Văn hóa và truyền thống", "Phân tích thông tin và ví dụ"),
            ("02", "Công việc và hiệu quả", "Mô tả quy trình và đánh giá"),
            ("03", "Nghiên cứu và giải pháp", "Tổng hợp ý tưởng và kết luận"),
        ],
    },
    CourseSpec {
        slug: "hsk-6-advanced",
        title: "HSK 6 · Chuyên sâu",
        subtitle: "Diễn đạt linh hoạt ở trình độ cao",
        description: "Thử thách với từ vựng HSK 6, văn phong trang trọng và các bài luyện tổng hợp bốn kỹ năng.",
        level: 5,
        category: 1,
        color: "#7C3AED",
        duration_hours: 60,
        lessons: [
            ("01", "Xung đột và thương lượng", "Luyện lập luận, phản biện và thỏa thuận"),
            ("02", "Chiến lược và xã hội", "Đọc phân tích và nêu hệ quả"),
            ("03", "Tư duy độc lập", "Viết quan điểm có dẫn chứng"),
        ],
    },
];

/// (code, title, description, icon, XP reward)
pub const ACHIEVEMENTS: &[(&str, &str, &str, &str, i32)] = &[
    ("streak-7", "7 ngày bền bỉ", "Duy trì chuỗi học trong 7 ngày.", "🔥", 100),
    ("words-100", "Vocabulary Master", "Học 100 từ vựng mới.", "📚", 200),
    ("listening-starter", "Listening Starter", "Hoàn thành 10 bài nghe.", "🎧", 120),
    ("hanzi-writer", "Hanzi Writer", "Luyện viết 20 chữ Hán.", "✍️", 150),
];

pub const DEMO_PASSWORD: &str = "DemoPass123!";
pub const DEMO_STUDENT_EMAIL: &str = "student@hanlearn.local";

/// (email, name, role code)
pub const DEMO_USERS: &[(&str, &str, &str)] = &[
    ("admin@hanlearn.local", "HanLearn Admin", "admin"),
    ("teacher@hanlearn.local", "Minh Anh", "teacher"),
    (DEMO_STUDENT_EMAIL, "Quyến", "student"),
    ("student2@hanlearn.local", "Linh Nguyễn", "student"),
    ("student3@hanlearn.local", "Nam Trần", "student"),
];

pub const COVER_IMAGE_URL: &str = "/course-media/hanlearn-course-cover.svg";
pub const DEMO_VIDEO_URL: &str = "https://interactive-examples.mdn.mozilla.net/media/cc0-videos/flower.mp4";
