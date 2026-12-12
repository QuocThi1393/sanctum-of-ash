// "Lời Kể Bên Tàn Lửa": the story told at the campfire. Every hero is a mercenary hired by Elra, the last priestess.
// Each hero keeps their own progress in player.story (see newStory). Text only lives here.

// Voice files that exist in assets/story/voice/ (name without .mp3). A cutscene line without one just shows its text.
export const VOICE = new Set(["intro_1", "intro_2", "intro_3", "intro_4", "intro_5", "end_1", "end_2", "end_3", "end_4",
  "endA_1", "endA_2", "endB_1", "endB_2"]);
const slide = (id, who, text, slow) => ({ id, img: `assets/story/${id}.jpg`, who, text, slow,
  voice: VOICE.has(id) ? `assets/story/voice/${id}.mp3` : null });

export const INTRO = [
  slide("intro_1", "", "Tro rơi như tuyết. Ba mùa rồi, lửa thánh chưa một lần cháy lại."),
  slide("intro_2", "", "Người ta trả tiền để ta giết. Lần này người trả là một nữ tu mù."),
  slide("intro_3", "Elra", "Ta không còn gì ngoài chỗ vàng này. Đủ để thuê một mạng người."),
  slide("intro_4", "Elra", "Hạ Mephisto. Mang về bốn mảnh Ấn Thánh. Đừng hỏi gì thêm.", 1.25),
  slide("intro_5", "Garrick", "Lính mới hả? Lời khuyên miễn phí: cầm tiền trước, đừng nghe hết chuyện.", 1.25),
];
export const ENDING = [
  slide("end_1", "Elra", "Ta là người thứ tư. Chìa khóa cuối nằm trong tay ta."),
  slide("end_2", "Elra", "Mira sắp chết. Hắn hứa cho nó sống. Ta mở cửa. Thánh Đường cháy."),
  slide("end_3", "Elra", "Bốn mảnh ấn đốt được hắn. Nhưng phải đốt cả thân xác đang chứa hắn."),
  slide("end_4", "Elra", "Đưa ta bốn mảnh ấn. Rồi cầm tiền và đi. Đó là hợp đồng.", 1.25),
];
export const END_A = [
  slide("endA_1", "", "Mira tự bước vào lửa. Tiếng đầu tiên, cũng là tiếng cuối cùng của cô: \"Mẹ.\"", 1.25),
  slide("endA_2", "Elra", "Cầm lấy. Đó là tất cả những gì ta còn. Đi đi.", 1.25),
];
export const END_B = [
  slide("endB_1", "Elra", "Tội của ta, ta tự trả.", 1.25),
  slide("endB_2", "Mira", "Mẹ nói... cảm ơn người.", 1.25),
];
export const CHOICE = {
  text: "(Bốn mảnh ấn nằm trong tay ngươi. Elra chờ. Mira nhìn ngươi, lần đầu tiên.)",
  keep: "Giữ hợp đồng — giao ấn",
  tear: "Xé hợp đồng — không giao",
};

// What Elra tells after each boss (normal difficulty). gold = that part of the pay.
export const CHAPTERS = {
  1: { gold: 1000, face: ["sad", "sad", "sad", "neutral"], lines: [
    "Vaelgor là người đầu tiên quỳ trước lửa thánh, và người đầu tiên bỏ nó.",
    "Khi dịch bệnh tới, hắn khóa hầm mộ với quân mình còn sống bên trong.",
    "Ta nghe tiếng họ cào cửa suốt bảy đêm.",
    "Mảnh ấn này... ấm như tay người. Ta giữ nó. Còn ba mảnh."] },
  2: { gold: 2000, face: ["neutral", "sad", "sad", "stern"], lines: [
    "Malakor sợ chết hơn sợ quỷ. Hắn đóng băng suối thánh để giữ mạng.",
    "Mùa đông đó, trẻ con trong thành chết vì sốt. Từng đứa một.",
    "...Mira thì không.",
    "Đừng nhìn nó như thế. Nó chỉ là một đứa may mắn."] },
  3: { gold: 3000, face: ["neutral", "stern", "sad"], lines: [
    "Ignis rèn ra Ấn Thánh. Bốn khóa, bốn người giữ.",
    "Vaelgor, Malakor, Ignis... và người thứ tư giữ chìa khóa cuối.",
    "Ta mệt rồi. Chương sau ta kể nốt."] },
};
export const GARRICK = {
  hello: ["Lính mới hả? Lời khuyên miễn phí: cầm tiền trước, đừng nghe hết chuyện.",
    "Bà ta trả gấp đôi giá thường. Ngươi không thấy lạ à?",
    "Đi đi. Ta còn phải băng lại cái tay này."],
  leave: "Ta đi trước một bước. Có chuyện ta phải tự hỏi lũ người chết.",
};
// Mira draws in the ash; the drawing changes with each chapter heard
export const MIRA_DRAWS = ["những vòng tròn chồng lên nhau", "một cánh cửa", "một người phụ nữ ôm đứa trẻ, sau lưng có đôi cánh quỷ",
  "bốn ổ khóa, ổ thứ tư bị gạch đi"];
export const ELRA_IDLE = ["Lửa vẫn còn yếu. Đi đi, lính thuê.", "Ta không cần ngươi thương hại. Ta cần mảnh ấn."];
// Garrick's journal: pages 1–3 lie near the stairs of Tầng Trên 1–3, page 4 beside his body in Tầng Trên 4
export const PAGES = [
  "Bà ta trả gấp đôi giá thường. Không ai trả gấp đôi để giết quỷ, trừ khi giấu gì đó.",
  "Con bé câm không có bóng dưới ánh lửa. Ta thề là ta thấy vậy.",
  "Thợ rèn kể: đêm đó, chìa khóa cuối nằm trong tay nữ tu. Không phải trong tay lũ phản bội.",
  "Hợp đồng không trả cho cái đầu Mephisto. Nó trả cho mạng con bé. Đừng mang mảnh ấn về.",
];
export const CORPSE_DONE = "Garrick nằm yên cạnh thanh kiếm sứt mẻ. Bạn để ông nghỉ.";
// Normal difficulty: what each boss says before the fight, and the last words when it falls
export const BOSS_STORY = {
  boss_vaelgor: { pre: ["Lại một kẻ được thuê. Nữ tu vẫn trả bằng vàng cháy à?", "Ta chôn ba trăm người dưới hầm này để cứu Thánh Đường.",
    "Họ vẫn đứng gác. Ngươi sẽ đứng cùng họ."], last: ["Ta không mở cửa... Hỏi Elra... ai cầm chìa khóa cuối..."] },
  boss_malakor: { pre: ["Ngươi lạnh không? Ở đây không ai chết nữa. Chỉ đóng băng.",
    "Ta giữ suối chữa bệnh cho riêng mình. Cái chết không có quyền với ta."], last: ["Đứa bé... lẽ ra đã chết mùa đông đó... Ai đã trả giá thay nó?"] },
  boss_ignis: { pre: ["Ngươi đến vì vàng. Ta hiểu. Ta cũng từng thế.", "Ta rèn ấn, rèn khóa, rèn cả búa vàng. Hắn chỉ cần mạ thêm một lớp."],
    last: ["Búa của ta... đứa học trò... nói với nó ta xin lỗi..."] },
  boss_meshifto: { pre: ["A, lính đánh thuê. Ngươi biết ai trả tiền cho ngươi không?",
    "Bà ta bán Thánh Đường cho ta để đổi lấy một hơi thở cho đứa con.", "Giết ta đi. Rồi xem bà ta còn bắt ngươi giết ai nữa."],
    last: ["Ta không chết đâu, lính thuê... Ta chỉ về nhà... trong con bé."] },
};
export const SMITH_IGNIS = {
  returned: "Thầy ta chết rồi à? Ít ra ông ấy chết khi còn nhớ tên ta.",
  sold: "Ngươi bán cây búa của thầy ta. Ngươi với ông ấy giống nhau đấy.",
  other: "Thầy ta... Ignis. Ông ấy từng là người tốt nhất ta biết.",
};
// After the ending: what the one who stayed at the fire says about Hang Ma Khẩu and Địa Ngục
export const EPILOGUE = {
  gate: "Lửa đã cháy lại, nhưng những người chết đêm đó vẫn chưa được về. Con chó ba đầu canh cổng giữ họ.",
  hell: "Cổng đã mở. Đây là đồng vàng cuối của Thánh Đường. Xuống đó, đưa họ về.",
  idleA: "Đi đi. Ta không còn gì để kể.",
  idleB: "Mẹ giữ lửa ba mùa. Giờ đến lượt em.",
};

export function newStory() {
  return { intro: false, heard: 0, pages: [false, false, false, false], badge: false, garrickGone: false, smithTold: false,
    ending: null, gate: false, gateHeard: false, souls: false, phase: 0, shards: [false, false, false, false], beastDone: false };
}

// Bộ sưu tập → Nhật ký: the mercenary's own account, one long page per Act (Hồi). A part is written once its phase is
// handed in (parts 1–4, then the ending seen: A kept / B torn, then Ma Khẩu and the questions that lead to Hồi II).
export const JOURNAL = {
  act1: {
    title: "Hồi I · Lời Kể Bên Tàn Lửa",
    parts: [
      "Ta là lính đánh thuê. Lần này người thuê ta là Elra, một nữ tu mù, trả bằng số vàng cuối cùng của bà: hạ Mephisto, mang về bốn mảnh Ấn Thánh, đừng hỏi gì thêm. Lão Garrick chỉ khuyên một câu: cầm tiền trước, đừng nghe hết chuyện. Vaelgor là kẻ đầu tiên phản bội lửa thánh. Mùa dịch năm ấy, hắn khóa hầm mộ khi quân của hắn còn sống bên trong. Trước khi chết hắn bảo ta đi hỏi Elra xem ai cầm chìa khóa cuối. Elra giữ mảnh ấn đầu tiên, còn Garrick bỏ đi, nói phải tự đi hỏi người chết.",
      "Malakor đóng băng suối thánh để giữ mạng cho riêng mình. Mùa đông đó trẻ con trong thành chết vì sốt, chỉ riêng Mira, đứa con gái câm của Elra, sống sót. Malakor chết với câu hỏi: ai đã trả giá thay đứa bé? Elra gạt đi, bảo Mira chỉ là đứa may mắn. Nhật ký Garrick để lại thì ghi: bà ta trả gấp đôi giá, và con bé không có bóng dưới ánh lửa.",
      "Ignis là người rèn ra Ấn Thánh: bốn ổ khóa, bốn người giữ. Ba người là Vaelgor, Malakor, Ignis; người thứ tư giữ chìa khóa cuối. Ông chết trong lời xin lỗi gửi người học trò, chính là gã thợ rèn ở lửa trại. Elra mệt mỏi, hẹn chương sau sẽ kể nốt.",
      "Ta tìm thấy xác Garrick cùng trang nhật ký cuối: hợp đồng không trả tiền cho cái đầu Mephisto, mà trả cho mạng con bé. Mephisto cười: Elra đã bán Thánh Đường để đổi lấy hơi thở cho đứa con, và hắn không chết, hắn chỉ về nhà, trong con bé. Elra thú nhận bà là người giữ khóa thứ tư. Năm đó Mira sắp chết, bà mở cửa cho hắn và Thánh Đường cháy rụi. Bốn mảnh ấn đốt được hắn, nhưng phải đốt luôn thân xác đang chứa hắn. “Đưa ta bốn mảnh ấn, cầm tiền và đi. Đó là hợp đồng.”",
    ],
    A: "Ta giao ấn. Mira tự bước vào lửa; tiếng đầu tiên cũng là tiếng cuối cùng của cô là “Mẹ”. Elra đưa ta tất cả những gì bà còn lại rồi đuổi ta đi. Ta cầm tiền. Đó là hợp đồng.",
    B: "Ta không giao ấn. Elra nói “Tội của ta, ta tự trả” rồi tự mình bước vào lửa. Lần đầu tiên Mira cất tiếng: “Mẹ nói... cảm ơn người.” Ta mang theo Đèn Lồng của Elra; từ nay Mira giữ lửa thay mẹ.",
    gate: "Lửa thánh đã cháy lại, nhưng những người chết đêm đó vẫn chưa được về: con chó ba đầu canh cổng đang giữ họ. Ta hạ nó, cánh cổng mở ra, và bên lửa trại hiện lên Đường tới Địa Ngục.",
    last: "Đêm ấy ta ngồi bên lửa, đếm lại những điều mình không biết. Ta là hiệp sĩ đánh thuê của Giáo hội Iluminas, kẻ cầm kiếm cho Ánh Sáng Cứu Rỗi. Vậy mà ta không nhớ mình đã thề trước mặt ai, và trước ngày nhận ấn hiệu của Giáo hội, ta là ai? Thánh Đường này từng là một ngọn đèn của Iluminas; đêm nó cháy, Ánh Sáng ở đâu, và vì sao Giáo hội không gửi lấy một người? Ai đã đưa ta tới đúng nơi Elra cần một mạng người: tình cờ, hay đã có kẻ trả tiền từ trước? Những linh hồn sau cánh cổng kia, liệu có ai còn nhớ tên thật của ta? Muốn biết, ta phải xuống đó.",
  },
};
