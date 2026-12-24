// backend/src/services/ctuSync.service.js
import { Category, Course, Post } from "../models/index.js";
import { removeVietnameseTones } from "../models/Course.js";

const CTU_CURRICULUM_URL = "https://www.ctu.edu.vn/dao-tao/ctdt-dai-hoc.html";
const GENERAL_COURSE_CATEGORY = "Đại cương & Môn chung";

// 1. DANH MỤC KHOA / TRƯỜNG CHUẨN CTU (KHÓA 51-52)
const CTU_STANDARD_UNITS = [
  {
    ctuKey: "cict",
    name: "Trường Công nghệ Thông tin & TT",
    slug: "truong-cntt-tt",
    color: "#10b981",
    description:
      "Công nghệ thông tin, Khoa học máy tính, Kỹ thuật phần mềm, Hệ thống thông tin, An toàn thông tin, Truyền thông đa phương tiện, Trí tuệ nhân tạo",
    aliases: [
      "Trường Công nghệ thông tin và truyền thông",
      "Công nghệ thông tin",
    ],
  },
  {
    ctuKey: "coe",
    name: "Trường Bách khoa",
    slug: "truong-bach-khoa",
    color: "#0284c7",
    description:
      "Kỹ thuật máy tính, Thiết kế vi mạch bán dẫn, Cơ khí, Cơ điện tử, Kỹ thuật điện, Điều khiển & Tự động hóa, Xây dựng, Kiến trúc, Kỹ thuật hóa học",
    aliases: ["Khoa Công nghệ"],
  },
  {
    ctuKey: "se",
    name: "Trường Kinh tế",
    slug: "truong-kinh-te",
    color: "#2563eb",
    description:
      "Quản trị kinh doanh, Tài chính - Ngân hàng, Kế toán, Kiểm toán, Kinh doanh quốc tế, Marketing, Thương mại điện tử, Logistics",
    aliases: ["Kinh tế"],
  },
  {
    ctuKey: "coa",
    name: "Trường Nông nghiệp",
    slug: "truong-nong-nghiep",
    color: "#ca8a04",
    description:
      "Khoa học cây trồng, Bảo vệ thực vật, Chăn nuôi, Thú y, Nông học, Khoa học đất, Sinh học ứng dụng",
    aliases: ["Nông nghiệp"],
  },
  {
    ctuKey: "caf",
    name: "Trường Thủy sản",
    slug: "truong-thuy-san",
    color: "#0891b2",
    description:
      "Nuôi trồng thủy sản, Bệnh học thủy sản, Quản lý nguồn lợi thủy sản, Công nghệ chế biến thủy sản",
    aliases: [],
  },
  {
    ctuKey: "soed",
    name: "Trường Sư phạm",
    slug: "truong-su-pham",
    color: "#c026d3",
    description:
      "Sư phạm Toán, Lý, Hóa, Sinh, Tin học, Ngữ văn, Lịch sử, Địa lý, Tiếng Anh, Tiếng Pháp, Giáo dục Tiểu học, Mầm non",
    aliases: [],
  },
  {
    ctuKey: "cns",
    name: "Trường Khoa học Tự nhiên",
    slug: "truong-khtn",
    color: "#0d9488",
    description:
      "Toán ứng dụng, Thống kê, Vật lý kỹ thuật, Hóa học, Hóa dược, Sinh học, Vi sinh vật học",
    aliases: [],
  },
  {
    ctuKey: "law",
    name: "Khoa Luật",
    slug: "khoa-luat",
    color: "#dc2626",
    description:
      "Luật hành chính, Luật thương mại, Luật tư pháp, Luật kinh tế, Pháp luật đại cương",
    aliases: ["Luật"],
  },
  {
    ctuKey: "sfl",
    name: "Khoa Ngoại ngữ",
    slug: "khoa-ngoai-ngu",
    color: "#7c3aed",
    description:
      "Ngôn ngữ Anh, Ngôn ngữ Pháp, Phiên dịch - Biên dịch tiếng Anh, Anh văn học thuật",
    aliases: ["Ngoại ngữ"],
  },
  {
    ctuKey: "spss",
    name: "Khoa Khoa học Chính trị, Xã hội và Nhân văn",
    slug: "khoa-khct-xhnv",
    color: "#e11d48",
    description:
      "Triết học, Chính trị học, Văn học, Lịch sử, Việt Nam học, Xã hội học, Tâm lý học giáo dục, Du lịch, Thông tin - Thư viện",
    aliases: [
      "Khoa Khoa học Chính trị",
      "Khoa KH Xã hội & Nhân văn",
      "Khoa Khoa học Chính trị và Xã hội và Nhân văn",
    ],
  },
  {
    ctuKey: "cenres",
    name: "Khoa Môi trường & TNTN",
    slug: "khoa-moi-truong-tntn",
    color: "#16a34a",
    description:
      "Quản lý đất đai, Quản lý tài nguyên và môi trường, Kỹ thuật môi trường, Khoa học môi trường",
    aliases: ["Khoa Môi trường và Tài nguyên thiên nhiên"],
  },
  {
    ctuKey: "ifb",
    name: "Viện CN Sinh học & Thực phẩm",
    slug: "vien-cnsh-thuc-pham",
    color: "#0f766e",
    description:
      "Công nghệ thực phẩm, Công nghệ sinh học, Đảm bảo chất lượng và an toàn thực phẩm",
    aliases: ["Viện Công nghệ sinh học và thực phẩm"],
  },
  {
    ctuKey: "mdi",
    name: "Viện Nghiên cứu Phát triển ĐBSCL",
    slug: "vien-nc-pt-dbscl",
    color: "#475569",
    description:
      "Phát triển nông thôn, Nghiên cứu biến đổi khí hậu và hệ thống canh tác vùng ĐBSCL",
    aliases: [],
  },
  {
    ctuKey: "kpe",
    name: "Khoa Giáo dục Thể chất",
    slug: "khoa-gdtc",
    color: "#d97706",
    description: "Giáo dục thể chất, Điền kinh, Bóng chuyền, Bóng đá, Bơi lội",
    aliases: [],
  },
  {
    ctuKey: "haugiang",
    name: "Cơ sở Hậu Giang",
    slug: "co-so-hau-giang",
    color: "#65a30d",
    description:
      "Các ngành đào tạo tại Khu Hòa An - Hậu Giang (Phát triển nông thôn, Kinh tế nông nghiệp...)",
    aliases: ["Khoa Phát triển Nông thôn"],
  },
];

// Map tên Khoa từ HTML của CTU -> Tên chuẩn trong Category của hệ thống
const CTU_FACULTY_NAME_MAP = {
  "Cơ sở Hậu Giang": "Cơ sở Hậu Giang",
  "Khoa Khoa học Chính trị, Xã hội và Nhân văn":
    "Khoa Khoa học Chính trị, Xã hội và Nhân văn",
  "Khoa Khoa học Chính trị và Xã hội và Nhân văn":
    "Khoa Khoa học Chính trị, Xã hội và Nhân văn",
  "Khoa Giáo dục thể chất": "Khoa Giáo dục Thể chất",
  "Khoa Luật": "Khoa Luật",
  "Khoa Môi trường và Tài nguyên thiên nhiên": "Khoa Môi trường & TNTN",
  "Khoa Ngoại ngữ": "Khoa Ngoại ngữ",
  "Trường Bách khoa": "Trường Bách khoa",
  "Trường Công nghệ thông tin và truyền thông":
    "Trường Công nghệ Thông tin & TT",
  "Trường Khoa học Tự nhiên": "Trường Khoa học Tự nhiên",
  "Trường Kinh tế": "Trường Kinh tế",
  "Trường Nông nghiệp": "Trường Nông nghiệp",
  "Trường Sư phạm": "Trường Sư phạm",
  "Trường Thủy sản": "Trường Thủy sản",
  "Viện Công nghệ sinh học và thực phẩm": "Viện CN Sinh học & Thực phẩm",
  "Viện Nghiên cứu Phát triển ĐBSCL": "Viện Nghiên cứu Phát triển ĐBSCL",
};

function normalizeFacultyLookupName(name) {
  return removeVietnameseTones(name).replace(/\s+/g, " ");
}

const NORMALIZED_FACULTY_NAME_MAP = new Map(
  Object.entries(CTU_FACULTY_NAME_MAP).map(([source, canonical]) => [
    normalizeFacultyLookupName(source),
    canonical,
  ]),
);

// Học phần dự phòng nếu mạng không truy cập được cổng CTU
const CTU_FALLBACK_COURSES = [
  {
    code: "ML014",
    name: "Triết học Mác - Lênin",
    credits: 3,
    category: "Đại cương & Môn chung",
    isGeneral: true,
  },
  {
    code: "ML016",
    name: "Kinh tế chính trị Mác - Lênin",
    credits: 2,
    category: "Đại cương & Môn chung",
    isGeneral: true,
  },
  {
    code: "ML018",
    name: "Chủ nghĩa xã hội khoa học",
    credits: 2,
    category: "Đại cương & Môn chung",
    isGeneral: true,
  },
  {
    code: "ML019",
    name: "Lịch sử Đảng Cộng sản Việt Nam",
    credits: 2,
    category: "Đại cương & Môn chung",
    isGeneral: true,
  },
  {
    code: "ML021",
    name: "Tư tưởng Hồ Chí Minh",
    credits: 2,
    category: "Đại cương & Môn chung",
    isGeneral: true,
  },
  {
    code: "KL001",
    name: "Pháp luật đại cương",
    credits: 2,
    category: "Đại cương & Môn chung",
    isGeneral: true,
  },
  {
    code: "QP010E",
    name: "Giáo dục quốc phòng và An ninh 1",
    credits: 2,
    category: "Đại cương & Môn chung",
    isGeneral: true,
  },
  {
    code: "QP011E",
    name: "Giáo dục quốc phòng và An ninh 2",
    credits: 2,
    category: "Đại cương & Môn chung",
    isGeneral: true,
  },
  {
    code: "QP012",
    name: "Giáo dục quốc phòng và An ninh 3",
    credits: 2,
    category: "Đại cương & Môn chung",
    isGeneral: true,
  },
  {
    code: "QP013",
    name: "Giáo dục quốc phòng và An ninh 4",
    credits: 2,
    category: "Đại cương & Môn chung",
    isGeneral: true,
  },
  {
    code: "XH023",
    name: "Anh văn căn bản 1",
    credits: 4,
    category: "Đại cương & Môn chung",
    isGeneral: true,
  },
  {
    code: "XH024",
    name: "Anh văn căn bản 2",
    credits: 3,
    category: "Đại cương & Môn chung",
    isGeneral: true,
  },
  {
    code: "XH025",
    name: "Anh văn căn bản 3",
    credits: 3,
    category: "Đại cương & Môn chung",
    isGeneral: true,
  },
  {
    code: "CT100",
    name: "Kỹ năng học đại học",
    credits: 2,
    category: "Đại cương & Môn chung",
    isGeneral: true,
  },
  {
    code: "KN001",
    name: "Kỹ năng mềm",
    credits: 2,
    category: "Đại cương & Môn chung",
    isGeneral: true,
  },
  {
    code: "CT101",
    name: "Lập trình căn bản A",
    credits: 4,
    category: "Trường Công nghệ Thông tin & TT",
  },
  {
    code: "CT177",
    name: "Cấu trúc dữ liệu",
    credits: 3,
    category: "Trường Công nghệ Thông tin & TT",
  },
  {
    code: "CT180",
    name: "Cơ sở dữ liệu",
    credits: 3,
    category: "Trường Công nghệ Thông tin & TT",
  },
  {
    code: "CT275",
    name: "Công nghệ Web",
    credits: 3,
    category: "Trường Công nghệ Thông tin & TT",
  },
];

const GENERAL_ML_COURSE_CODES = new Set([
  "ML007",
  "ML014",
  "ML016",
  "ML018",
  "ML019",
  "ML021",
]);

export function detectGeneralCourse(code = "") {
  const c = String(code).trim().toUpperCase();
  return (
    GENERAL_ML_COURSE_CODES.has(c) ||
    /^QP\d{3}E?$/.test(c) ||
    /^TC\d{3}[A-Z]?$/.test(c) ||
    c === "KL001" ||
    c === "CT100" ||
    c === "KN001" ||
    /^XH02[345]$/.test(c) ||
    /^TN0(01|02|10|12)[A-Z]?$/.test(c)
  );
}

function decodeHtmlEntities(str = "") {
  return String(str)
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&quot;/gi, '"')
    .replace(/&#0*39;/gi, "'")
    .replace(/&#(\d+);/g, (_m, dec) => String.fromCharCode(Number(dec)))
    .replace(/\s+/g, " ")
    .trim();
}

function stripTags(html = "") {
  return decodeHtmlEntities(String(html).replace(/<[^>]*>/g, " "));
}

// Parse các dòng học phần từ bảng HTML trả về bởi subject.php
function parseCoursesFromSubjectHtml(html) {
  const items = [];
  const rowRegex = /<tr\b[^>]*>([\s\S]*?)<\/tr>/gi;
  let rowMatch;

  while ((rowMatch = rowRegex.exec(html)) !== null) {
    const rowHtml = rowMatch[1];
    const cells = [];
    const tdRegex = /<td\b[^>]*>([\s\S]*?)<\/td>/gi;
    let tdMatch;
    while ((tdMatch = tdRegex.exec(rowHtml)) !== null) {
      cells.push(stripTags(tdMatch[1]));
    }

    // Bảng CTU có 4 cột: Stt | Mã học phần | Tên học phần | Số tín chỉ
    if (cells.length >= 4 && /^\d+$/.test(cells[0])) {
      const code = cells[1].toUpperCase();
      const name = cells[2].replace(/\s*\(\*\)\s*$/g, "").trim();
      const credits = Number.parseInt(cells[3], 10);

      if (/^[A-Z]{2,5}\d{2,4}[A-Z]?$/i.test(code) && name) {
        items.push({
          code,
          name,
          credits: Number.isFinite(credits) ? credits : 3,
        });
      }
    }
  }
  return items;
}

function parseProgramsFromBranchHtml(html) {
  const programs = [];
  const rowRegex = /<p\b[^>]*>([\s\S]*?)<\/p>/gi;
  let rowMatch;

  while ((rowMatch = rowRegex.exec(html)) !== null) {
    const rowHtml = rowMatch[1];
    const queryMatch = /nganh_id=(\d+)&pr=([^"'&\s]+)/i.exec(rowHtml);
    if (!queryMatch) continue;

    programs.push({
      query: `nganh_id=${queryMatch[1]}&pr=${queryMatch[2]}`,
    });
  }

  return programs;
}

async function fetchTextSafe(url, options = {}) {
  const res = await fetch(url, {
    signal: AbortSignal.timeout(8000),
    headers: {
      "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) StudyHubCTU/1.0",
      Accept: "text/html,application/xhtml+xml,*/*",
      ...(options.headers || {}),
    },
    method: options.method || "GET",
    body: options.body,
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return await res.text();
}

// Crawl danh sách đơn vị và từng chương trình đào tạo để giữ đủ liên kết khoa.
async function tryCrawlAllCtuCourses() {
  try {
    const mainHtml = await fetchTextSafe(CTU_CURRICULUM_URL);

    // Tìm tất cả <iframe src="..."> trên trang ctdt-dai-hoc.html
    const iframeSrcs = [];
    const iframeRegex = /<iframe[^>]+src=["']([^"']+)["']/gi;
    let m;
    while ((m = iframeRegex.exec(mainHtml)) !== null) {
      const resolved = new URL(m[1], CTU_CURRICULUM_URL).toString();
      iframeSrcs.push(resolved);
    }

    let frameUrl = "";
    let frameHtml = "";
    for (const candidate of iframeSrcs) {
      try {
        const html = await fetchTextSafe(candidate);
        if (html.includes("subject.php") || html.includes("sttkhoa")) {
          frameUrl = candidate;
          frameHtml = html;
          break;
        }
      } catch {
        // thử iframe tiếp theo
      }
    }

    if (!frameUrl || !frameHtml) return null;

    // Bóc tách danh sách Khoa & tham số sttkhoa=...&pr=... từ frameHtml
    const facultyCalls = [];
    const seenStt = new Set();
    const linkRegex =
      /subject\.php['"]?\s*,\s*['"]?(sttkhoa=(\d+)&pr=([^'"&]+))['"][^>]*title=["']([^"']+)["']/gi;
    let fm;
    while ((fm = linkRegex.exec(frameHtml)) !== null) {
      const query = fm[1];
      const sttkhoa = fm[2];
      const rawTitle = decodeHtmlEntities(fm[4]);
      if (!seenStt.has(sttkhoa)) {
        seenStt.add(sttkhoa);
        facultyCalls.push({
          query,
          facultyName:
            NORMALIZED_FACULTY_NAME_MAP.get(
              normalizeFacultyLookupName(rawTitle),
            ) || rawTitle,
        });
      }
    }

    if (!facultyCalls.length) return null;

    const subjectBaseUrl = new URL("subject.php", frameUrl).toString();
    const branchBaseUrl = new URL("branch.php", frameUrl).toString();
    const courseMap = new Map(); // code -> { code, name, credits, faculties: Set }
    const programMap = new Map(); // query -> { query, faculties: Set }
    const crawlStats = {
      branchQueriesFailed: 0,
      facultyFallbacks: 0,
      facultiesWithoutPrograms: 0,
      facultyQueriesFailed: 0,
      programsFailed: 0,
    };

    const addCourses = (rows, facultyNames) => {
      for (const row of rows) {
        let course = courseMap.get(row.code);
        if (!course) {
          course = {
            code: row.code,
            name: row.name,
            credits: row.credits,
            faculties: new Set(),
          };
          courseMap.set(row.code, course);
        }
        for (const facultyName of facultyNames) {
          if (facultyName) course.faculties.add(facultyName);
        }
      }
    };

    // Lấy danh sách ngành của từng Khoa/Trường trước khi crawl chương trình.
    for (let i = 0; i < facultyCalls.length; i += 4) {
      const batch = facultyCalls.slice(i, i + 4);
      const batchResults = await Promise.all(
        batch.map(async ({ query, facultyName }) => {
          try {
            const html = await fetchTextSafe(branchBaseUrl, {
              method: "POST",
              headers: { "Content-Type": "application/x-www-form-urlencoded" },
              body: query,
            });
            return {
              facultyName,
              programs: parseProgramsFromBranchHtml(html),
              failed: false,
            };
          } catch {
            return { facultyName, programs: [], failed: true };
          }
        }),
      );

      for (const result of batchResults) {
        if (result.failed) crawlStats.branchQueriesFailed++;
        if (!result.failed && !result.programs.length) {
          crawlStats.facultiesWithoutPrograms++;
        }
        for (const program of result.programs) {
          const existing = programMap.get(program.query);
          if (existing) {
            existing.faculties.add(result.facultyName);
          } else {
            programMap.set(program.query, {
              ...program,
              faculties: new Set([result.facultyName]),
            });
          }
        }
      }
    }

    const facultiesWithPrograms = new Set(
      [...programMap.values()].flatMap((program) => [...program.faculties]),
    );
    const fallbackFacultyCalls = facultyCalls.filter(
      ({ facultyName }) => !facultiesWithPrograms.has(facultyName),
    );
    crawlStats.facultyFallbacks = fallbackFacultyCalls.length;

    // Chỉ dùng danh sách theo đơn vị khi không lấy được chương trình của đơn vị đó.
    for (let i = 0; i < fallbackFacultyCalls.length; i += 4) {
      const batch = fallbackFacultyCalls.slice(i, i + 4);
      const batchResults = await Promise.all(
        batch.map(async ({ query, facultyName }) => {
          try {
            let html = await fetchTextSafe(subjectBaseUrl, {
              method: "POST",
              headers: { "Content-Type": "application/x-www-form-urlencoded" },
              body: query,
            });
            let parsed = parseCoursesFromSubjectHtml(html);

            if (!parsed.length) {
              html = await fetchTextSafe(`${subjectBaseUrl}?${query}`);
              parsed = parseCoursesFromSubjectHtml(html);
            }
            return { rows: parsed, facultyName, failed: !parsed.length };
          } catch {
            return { rows: [], facultyName, failed: true };
          }
        }),
      );

      for (const result of batchResults) {
        if (result.failed) crawlStats.facultyQueriesFailed++;
        addCourses(result.rows, [result.facultyName]);
      }
    }

    const programs = [...programMap.values()];
    for (let i = 0; i < programs.length; i += 4) {
      const batch = programs.slice(i, i + 4);
      const batchResults = await Promise.all(
        batch.map(async (program) => {
          try {
            let html = await fetchTextSafe(subjectBaseUrl, {
              method: "POST",
              headers: { "Content-Type": "application/x-www-form-urlencoded" },
              body: program.query,
            });
            let rows = parseCoursesFromSubjectHtml(html);

            if (!rows.length) {
              html = await fetchTextSafe(`${subjectBaseUrl}?${program.query}`);
              rows = parseCoursesFromSubjectHtml(html);
            }
            return {
              rows,
              faculties: [...program.faculties],
              failed: !rows.length,
            };
          } catch {
            return {
              rows: [],
              faculties: [...program.faculties],
              failed: true,
            };
          }
        }),
      );

      for (const result of batchResults) {
        if (result.failed) crawlStats.programsFailed++;
        addCourses(result.rows, result.faculties);
      }
    }

    if (!courseMap.size) return null;

    // Chỉ phân loại theo mã đại cương; môn dùng ở nhiều khoa vẫn là môn bình thường.
    const finalList = [];
    for (const item of courseMap.values()) {
      const isGeneral = detectGeneralCourse(item.code);
      if (item.code.startsWith("TC")) {
        item.faculties.add("Khoa Giáo dục Thể chất");
      }
      const faculties = [...item.faculties];
      const firstFaculty = faculties[0] || GENERAL_COURSE_CATEGORY;
      finalList.push({
        code: item.code,
        name: item.name,
        credits: item.credits,
        isGeneral,
        category: firstFaculty,
        faculties,
      });
    }

    return {
      courses: finalList,
      crawlStats: {
        ...crawlStats,
        programsCrawled: programs.length - crawlStats.programsFailed,
      },
    };
  } catch {
    return null;
  }
}

// ========================================================
// 2. ĐỒNG BỘ DANH MỤC KHOA / TRƯỜNG
// ========================================================
export async function syncCtuCategoriesData() {
  let created = 0;
  let updated = 0;
  let migratedPosts = 0;
  const deactivatedGeneral = await Category.updateMany(
    {
      $or: [
        { ctuKey: "general" },
        { source: "ctu", name: GENERAL_COURSE_CATEGORY },
      ],
    },
    { $set: { active: false } },
  );

  for (const item of CTU_STANDARD_UNITS) {
    const nameCandidates = [item.name, ...(item.aliases || [])];
    const existing = await Category.findOne({
      $or: [{ ctuKey: item.ctuKey }, { name: { $in: nameCandidates } }],
    });

    if (!existing) {
      await Category.create({
        name: item.name,
        slug: item.slug,
        ctuKey: item.ctuKey,
        source: "ctu",
        description: item.description,
        type: "both",
        active: true,
        color: item.color,
      });
      created++;
      continue;
    }

    const oldName = existing.name;
    let changed = false;

    if (existing.ctuKey !== item.ctuKey) {
      existing.ctuKey = item.ctuKey;
      changed = true;
    }
    if (existing.source !== "ctu") {
      existing.source = "ctu";
      changed = true;
    }
    if (existing.slug !== item.slug) {
      existing.slug = item.slug;
      changed = true;
    }
    if (!existing.description) {
      existing.description = item.description;
      changed = true;
    }
    if (!existing.color || existing.color === "#10b981") {
      existing.color = item.color;
      changed = true;
    }

    if (oldName !== item.name) {
      const conflict = await Category.findOne({
        name: item.name,
        _id: { $ne: existing._id },
      });
      if (!conflict) {
        existing.name = item.name;
        changed = true;
        const result = await Post.updateMany(
          { category: oldName },
          { $set: { category: item.name } },
        );
        migratedPosts += result.modifiedCount || 0;
      }
    }

    if (changed) {
      await existing.save();
      updated++;
    }
  }

  return {
    created,
    updated,
    migratedPosts,
    deactivated: deactivatedGeneral.modifiedCount || 0,
    totalStandard: CTU_STANDARD_UNITS.length,
  };
}

// ========================================================
// 3. ĐỒNG BỘ HỌC PHẦN TỪ CTU (CRAWL THẬT + BULKWRITE SIÊU TỐC)
// ========================================================
export async function syncCtuCoursesData(customList = null) {
  let sourceMode = "custom";
  let list = Array.isArray(customList) && customList.length ? customList : null;
  let crawlStats = null;

  if (!list) {
    const crawled = await tryCrawlAllCtuCourses();
    if (crawled && crawled.courses.length > 0) {
      list = crawled.courses;
      sourceMode = "crawl-ctu";
    } else {
      list = CTU_FALLBACK_COURSES;
      sourceMode = "fallback-seed";
    }
    if (crawled) {
      crawlStats = crawled.crawlStats;
    }
  }

  const coursesByCode = new Map();

  for (const raw of list) {
    const code = String(raw.code || "")
      .trim()
      .toUpperCase();
    const name = String(raw.name || "").trim();
    if (!code || !name) continue;

    let rawFaculties = [];
    if (Array.isArray(raw.faculties)) {
      rawFaculties = raw.faculties;
    } else if (raw.category && raw.category !== GENERAL_COURSE_CATEGORY) {
      rawFaculties = [raw.category];
    }
    const faculties = [
      ...new Set(
        rawFaculties
          .map((faculty) => String(faculty || "").trim())
          .filter(Boolean),
      ),
    ];
    const existing = coursesByCode.get(code);
    if (existing) {
      existing.faculties = [...new Set([...existing.faculties, ...faculties])];
      continue;
    }

    coursesByCode.set(code, { ...raw, code, name, faculties });
  }

  const ops = [];
  for (const raw of coursesByCode.values()) {
    const { code, name, faculties } = raw;

    const isGeneral =
      raw.isGeneral !== undefined
        ? Boolean(raw.isGeneral)
        : detectGeneralCourse(code);
    const category =
      faculties[0] || String(raw.category || GENERAL_COURSE_CATEGORY).trim();
    const credits = Number.isFinite(Number(raw.credits))
      ? Number(raw.credits)
      : 3;
    const searchText = removeVietnameseTones(`${code} ${name}`);
    const set = {
      name,
      credits,
      isGeneral,
      source: "ctu",
      searchText,
    };
    if (faculties.length || !isGeneral) {
      set.category = category;
      set.faculties = faculties;
    }
    const setOnInsert = { code, active: true };
    if (set.category === undefined) setOnInsert.category = category;
    if (set.faculties === undefined) setOnInsert.faculties = faculties;

    ops.push({
      updateOne: {
        filter: { code },
        update: {
          $set: set,
          $setOnInsert: setOnInsert,
        },
        upsert: true,
      },
    });
  }

  if (!ops.length) {
    return { created: 0, updated: 0, total: 0, sourceMode };
  }

  const bulkRes = await Course.bulkWrite(ops, { ordered: false });
  const created = bulkRes.upsertedCount || 0;
  const updated = bulkRes.modifiedCount || 0;

  return {
    created,
    updated,
    total: ops.length,
    sourceMode,
    ...(crawlStats || {}),
  };
}
