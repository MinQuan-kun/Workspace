import type {
  AchievementItem,
  CertificateItem,
  GamePrototype,
  JourneyEntry,
  ProjectItem,
  SkillItem,
} from "@/types/portfolio";

export const CONTACT_INFO = {
  name: "Nguyễn Hữu Minh Quân",
  alias: "Ikkun",
  email: "minquan2705@gmail.com",
  phone: "0966.846.502",
  phoneHref: "tel:0966846502",
  github: "https://github.com/MinQuan-kun",
  githubHandle: "@MinQuan-kun",
  linkedin:
    "https://www.linkedin.com/in/nguy%E1%BB%85n-h%E1%BB%AFu-minh-qu%C3%A2n-92206139b",
  facebook: "https://www.facebook.com/lkkunnn",
  discordUserId: "757061413830131712",
  lanyardUrl:
    "https://lanyard.kyrie25.dev/api/757061413830131712?imgStyle=circle&animatedDecoration=true&hideProfile=false&showBanner=animated&bannerFilter=blur(5px)%20brightness(0.2)%20contrast(1.2)&gradient=6a11cb-2575fc&waveColor=transparent&waveSpotifyColor=transparent&borderRadius=20px&hideNameplate=false&hideClan=false",
};

export const SKILLS: SkillItem[] = [
  {
    id: "react",
    name: "React / Next.js",
    category: "frontend",
    level: { en: "Core Stack", vi: "Thành thạo" },
    usage: {
      en: "Built multi-page web apps, admin dashboards, and SSR/App Router interfaces with clean component architecture.",
      vi: "Xây dựng web app đa trang, trang quản trị và giao diện Next.js App Router với kiến trúc component rõ ràng.",
    },
    projects: ["CyberOps Manager", "Ciname Galyxa", "RoadMap GameDev"],
    highlight: true,
  },
  {
    id: "typescript",
    name: "TypeScript",
    category: "frontend",
    level: { en: "Core Stack", vi: "Thành thạo" },
    usage: {
      en: "Strict type-safe data modeling, API contracts, and UI state across modern React and Node.js projects.",
      vi: "Định nghĩa kiểu dữ liệu chặt chẽ cho API, state và component trong các dự án React và Node.js.",
    },
    projects: ["IKKUN.EXE", "CyberOps Manager"],
    highlight: true,
  },
  {
    id: "tailwind",
    name: "Tailwind CSS",
    category: "frontend",
    level: { en: "Core Stack", vi: "Thành thạo" },
    usage: {
      en: "Rapid responsive styling, design-token systems, dark HUD surfaces, and accessible component layouts.",
      vi: "Thiết kế giao diện responsive nhanh, hệ thống design token và bố cục dark-mode hiện đại.",
    },
    projects: ["Mirai Store", "RoadMap GameDev", "Ciname Galyxa"],
  },
  {
    id: "nodejs",
    name: "Node.js / Express",
    category: "backend",
    level: { en: "Core Stack", vi: "Thành thạo" },
    usage: {
      en: "Developed RESTful APIs, JWT authentication flows, Socket.io real-time events, and role-based access control.",
      vi: "Phát triển REST API, xác thực JWT, sự kiện thời gian thực với Socket.io và phân quyền RBAC.",
    },
    projects: ["CyberOps Manager", "Ciname Galyxa", "Manager App"],
    highlight: true,
  },
  {
    id: "nestjs",
    name: "NestJS / FastAPI",
    category: "backend",
    level: { en: "Working Knowledge", vi: "Ứng dụng tốt" },
    usage: {
      en: "Modular backend services, DTO validation, and structured API documentation.",
      vi: "Xây dựng backend theo module, validate DTO và chuẩn hóa tài liệu API.",
    },
    projects: ["Backend APIs"],
  },
  {
    id: "laravel",
    name: "PHP / Laravel 11",
    category: "backend",
    level: { en: "Applied", vi: "Đã triển khai" },
    usage: {
      en: "Built full-stack e-commerce platform with payment gateway integration (MoMo/PayPal) and AI recommendations.",
      vi: "Xây dựng nền tảng thương mại điện tử tích hợp thanh toán MoMo/PayPal và hệ thống gợi ý AI.",
    },
    projects: ["Mirai Store"],
  },
  {
    id: "unity",
    name: "Unity & C#",
    category: "game",
    level: { en: "Game Focus", vi: "Trọng tâm Game" },
    usage: {
      en: "Implemented 2D platformer physics, double-jump mechanics, sprite animation state machines, and WebGL builds.",
      vi: "Triển khai vật lý 2D platformer, cơ chế double-jump, state machine animation và build WebGL.",
    },
    projects: ["Basic Platformer"],
    highlight: true,
  },
  {
    id: "python-opengl",
    name: "Python / OpenGL",
    category: "game",
    level: { en: "Applied", vi: "Đã triển khai" },
    usage: {
      en: "Created a 2D RPG from scratch with custom rendering, tilemap exploration, and turn-based combat logic.",
      vi: "Tự xây dựng game RPG 2D với OpenGL, khám phá bản đồ và hệ thống chiến đấu theo lượt.",
    },
    projects: ["UsagiMon"],
  },
  {
    id: "unreal",
    name: "Unreal Engine / C++",
    category: "game",
    level: { en: "Exploring", vi: "Đang nghiên cứu" },
    usage: {
      en: "Learning C++ gameplay scripting, level prototyping, and 3D scene composition.",
      vi: "Tìm hiểu lập trình gameplay C++, dựng level thử nghiệm và bố cục cảnh 3D.",
    },
    projects: ["Game Prototypes"],
  },
  {
    id: "postgresql",
    name: "PostgreSQL / SQL Server",
    category: "database",
    level: { en: "Core Stack", vi: "Thành thạo" },
    usage: {
      en: "Relational schema design, transactional queries for billing/booking, and indexing.",
      vi: "Thiết kế lược đồ quan hệ, truy vấn giao dịch cho hệ thống đặt chỗ và thanh toán.",
    },
    projects: ["CyberOps Manager"],
    highlight: true,
  },
  {
    id: "mongodb",
    name: "MongoDB / Redis",
    category: "database",
    level: { en: "Core Stack", vi: "Thành thạo" },
    usage: {
      en: "Document modeling for catalogs, roadmaps, and caching strategies for faster API responses.",
      vi: "Thiết kế dữ liệu NoSQL cho danh mục sản phẩm, lộ trình học và tối ưu tốc độ phản hồi.",
    },
    projects: ["Mirai Store", "Ciname Galyxa", "Manager App"],
  },
  {
    id: "docker",
    name: "Docker & Git",
    category: "devops",
    level: { en: "Applied", vi: "Đã triển khai" },
    usage: {
      en: "Containerized full-stack applications with Docker Compose and managed collaborative Git workflows.",
      vi: "Đóng gói ứng dụng bằng Docker Compose và quản lý mã nguồn nhóm qua Git/GitHub.",
    },
    projects: ["Mirai Store", "All Repositories"],
    highlight: true,
  },
];

export const PROJECTS: ProjectItem[] = [
  {
    slug: "cyberops-manager",
    code: "QUEST-001",
    title: "CyberOps Manager",
    subtitle: {
      en: "Real-Time Cyber Café Management & AI Support Platform",
      vi: "Hệ Thống Quản Lý Tiệm Net Thời Gian Thực & Hỗ Trợ AI",
    },
    category: "web",
    tags: ["Next.js", "Node.js", "Gemini AI", "PostgreSQL", "Socket.io"],
    status: "completed",
    featured: true,
    image: "/images/projects/InternetCoffee.png",
    demoUrl: "https://internet-coffee-manager-d87o.onrender.com",
    githubUrl: "https://github.com/mrt223/internet-coffee-manager",
    role: {
      en: "Full-Stack Developer (Team Project)",
      vi: "Lập trình viên Full-Stack (Dự án nhóm)",
    },
    overview: {
      en: "CyberOps Manager is a comprehensive management platform for internet cafés and cyber gaming centers. It unifies real-time workstation status mapping, customer top-up and session tracking, F&B ordering, and an integrated Gemini AI assistant.",
      vi: "CyberOps Manager là nền tảng quản lý toàn diện cho tiệm net và cyber game. Hệ thống kết hợp sơ đồ máy tính thời gian thực, quản lý nạp tiền và phiên chơi, gọi món trực tuyến cùng trợ lý Gemini AI.",
    },
    objectives: [
      {
        en: "Synchronize workstation availability and active sessions in real time across staff dashboards.",
        vi: "Đồng bộ trạng thái máy tính và phiên sử dụng theo thời gian thực trên màn hình quản trị.",
      },
      {
        en: "Streamline customer top-up, billing, and food/drink ordering workflows.",
        vi: "Tối ưu quy trình nạp tiền, thanh toán và gọi đồ ăn/thức uống trực tiếp tại máy.",
      },
      {
        en: "Provide instant customer assistance through an embedded Gemini AI support chat.",
        vi: "Tích hợp trợ lý Gemini AI hỗ trợ giải đáp thắc mắc khách hàng tức thì.",
      },
    ],
    features: [
      {
        en: "Interactive real-time PC map powered by Socket.io events.",
        vi: "Sơ đồ máy tính tương tác thời gian thực sử dụng Socket.io.",
      },
      {
        en: "Customer balance management, session timer, and revenue reporting.",
        vi: "Quản lý số dư tài khoản, đếm giờ phiên chơi và thống kê doanh thu.",
      },
      {
        en: "Online F&B menu ordering with live order status notifications.",
        vi: "Đặt món trực tuyến với thông báo trạng thái đơn hàng tức thời.",
      },
      {
        en: "Gemini AI customer support assistant integrated into the client portal.",
        vi: "Trợ lý ảo Gemini AI hỗ trợ khách hàng ngay trên cổng thông tin.",
      },
    ],
    architecture: {
      en: "Next.js frontend communicates with a Node.js REST & WebSocket backend backed by PostgreSQL for transactional integrity and Gemini API for conversational assistance.",
      vi: "Frontend Next.js giao tiếp với backend Node.js qua REST API và WebSocket (Socket.io), lưu trữ dữ liệu giao dịch trên PostgreSQL và kết nối Gemini API.",
    },
    challenges: [
      {
        challenge: {
          en: "Keeping multiple admin and client views synchronized without stale workstation states.",
          vi: "Đảm bảo trạng thái máy giữa màn hình quản trị và khách hàng luôn đồng bộ không bị trễ.",
        },
        solution: {
          en: "Structured room-based Socket.io broadcast events triggered on every session state transition.",
          vi: "Thiết kế hệ thống sự kiện Socket.io theo phòng, phát tín hiệu ngay khi phiên máy thay đổi.",
        },
      },
    ],
  },
  {
    slug: "roadmap-gamedev",
    code: "QUEST-002",
    title: "RoadMap GameDev",
    subtitle: {
      en: "Interactive Game Development Career & Learning Roadmap Platform",
      vi: "Nền Tảng Xây Dựng Lộ Trình Học Tập & Nghề Nghiệp Game Dev",
    },
    category: "web",
    tags: ["React", "Tailwind CSS", "Node.js", "Express"],
    status: "completed",
    featured: true,
    image: "/images/projects/GameNode.png",
    demoUrl: "https://roadmap-gamedev.onrender.com",
    githubUrl: "https://github.com/MinQuan-kun/RoadMap_GameDev.git",
    role: {
      en: "Full-Stack Developer",
      vi: "Lập trình viên Full-Stack",
    },
    overview: {
      en: "A specialized learning platform helping aspiring game developers discover structured career paths, build custom drag-and-drop skill roadmaps, take career orientation quizzes, and explore relevant job opportunities.",
      vi: "Nền tảng chuyên biệt giúp người mới định hướng nghề nghiệp Game Development thông qua công cụ dựng lộ trình kéo thả, bài trắc nghiệm định hướng và tìm kiếm cơ hội việc làm.",
    },
    objectives: [
      {
        en: "Make complex Game Dev roles (Programmer, Designer, Artist) easy to navigate for beginners.",
        vi: "Hệ thống hóa các vai trò trong ngành Game (Programmer, Designer, Artist) cho người mới.",
      },
      {
        en: "Allow learners to customize and track their own node-based learning progress.",
        vi: "Cho phép người học tự tùy chỉnh và theo dõi tiến độ qua sơ đồ node trực quan.",
      },
    ],
    features: [
      {
        en: "Drag-and-drop interactive roadmap node builder.",
        vi: "Trình tạo lộ trình tương tác dạng kéo thả trực quan.",
      },
      {
        en: "Career orientation quiz recommending tailored Game Dev tracks.",
        vi: "Bài trắc nghiệm gợi ý hướng đi phù hợp trong ngành Game.",
      },
      {
        en: "Curated job & opportunity discovery section.",
        vi: "Tích hợp tìm kiếm việc làm và cơ hội thực tập ngành Game.",
      },
    ],
    architecture: {
      en: "React SPA with Tailwind CSS communicating with an Express/Node.js API server for roadmap persistence and quiz evaluation.",
      vi: "Ứng dụng React + Tailwind CSS kết nối với máy chủ Node.js/Express để lưu trữ lộ trình và xử lý bài đánh giá.",
    },
    challenges: [
      {
        challenge: {
          en: "Designing an intuitive drag-and-drop node UX that remains usable across screen sizes.",
          vi: "Thiết kế trải nghiệm kéo thả sơ đồ node trực quan và mượt mà.",
        },
        solution: {
          en: "Separated node state management from canvas pan/zoom transforms for predictable interactions.",
          vi: "Tách biệt state quản lý node khỏi thao tác kéo/thu phóng canvas để phản hồi ổn định.",
        },
      },
    ],
  },
  {
    slug: "mirai-store",
    code: "QUEST-003",
    title: "Mirai Store",
    subtitle: {
      en: "AI-Assisted Digital Game E-Commerce Platform",
      vi: "Hệ Thống Bán Game Bản Quyền Tích Hợp AI Chatbot",
    },
    category: "web",
    tags: ["Laravel 11", "MongoDB", "TailwindCSS", "Docker", "AI Chatbot"],
    status: "completed",
    featured: true,
    image: "/images/projects/MiraiShop.png",
    demoUrl: "https://mirai-store-pzz3.onrender.com",
    githubUrl: "https://github.com/minquan-kun/shop_game",
    role: {
      en: "Full-Stack Developer",
      vi: "Lập trình viên Full-Stack",
    },
    overview: {
      en: "Mirai Store is a licensed digital game marketplace built with Laravel 11 and MongoDB, featuring an AI recommendation chatbot, smart game discovery, and integrated MoMo & PayPal checkout.",
      vi: "Mirai Store là hệ thống thương mại điện tử bán game bản quyền xây dựng bằng Laravel 11 và MongoDB, tích hợp AI Chatbot tư vấn, gợi ý game thông minh và thanh toán MoMo/PayPal.",
    },
    objectives: [
      {
        en: "Deliver a smooth digital storefront with automated key delivery and multi-gateway payments.",
        vi: "Xây dựng cửa hàng trực tuyến mượt mà hỗ trợ đa cổng thanh toán.",
      },
      {
        en: "Enhance game discovery using an AI chatbot and recommendation logic.",
        vi: "Nâng cao trải nghiệm tìm kiếm game qua AI Chatbot và hệ thống gợi ý.",
      },
    ],
    features: [
      {
        en: "AI Chatbot for game inquiries and personalized recommendations.",
        vi: "AI Chatbot hỗ trợ tư vấn và gợi ý game theo sở thích.",
      },
      {
        en: "Integrated MoMo and PayPal payment gateways.",
        vi: "Tích hợp thanh toán trực tuyến qua MoMo và PayPal.",
      },
      {
        en: "Containerized deployment using Docker.",
        vi: "Đóng gói môi trường triển khai đồng nhất với Docker.",
      },
    ],
    architecture: {
      en: "Laravel 11 MVC backend paired with MongoDB for flexible game catalog schemas, styled with TailwindCSS and packaged in Docker.",
      vi: "Backend Laravel 11 kết hợp MongoDB cho danh mục sản phẩm linh hoạt, giao diện TailwindCSS và đóng gói bằng Docker.",
    },
    challenges: [
      {
        challenge: {
          en: "Handling asynchronous payment callbacks reliably across two different providers.",
          vi: "Xử lý callback xác nhận thanh toán bất đồng bộ từ hai cổng MoMo và PayPal.",
        },
        solution: {
          en: "Implemented idempotent order verification endpoints and clear transaction status logging.",
          vi: "Xây dựng endpoint xác thực đơn hàng chống trùng lặp và lưu log giao dịch chi tiết.",
        },
      },
    ],
  },
  {
    slug: "ciname-galyxa",
    code: "QUEST-004",
    title: "Ciname Galyxa",
    subtitle: {
      en: "Full-Stack Online Cinema Ticket & Seat Booking System",
      vi: "Hệ Thống Đặt Vé Xem Phim & Chọn Ghế Trực Tuyến",
    },
    category: "web",
    tags: ["Next.js 14", "Node.js", "MongoDB", "Tailwind CSS", "JWT Auth"],
    status: "completed",
    featured: false,
    image: "/images/projects/CinameGalyxa.png",
    demoUrl: "https://ciname-galyxa.onrender.com",
    githubUrl: "https://github.com/minquan-kun/ciname_galyxa",
    role: {
      en: "Full-Stack Developer",
      vi: "Lập trình viên Full-Stack",
    },
    overview: {
      en: "A modern online movie ticket booking platform supporting interactive seat selection, snack combo ordering, JWT-authenticated accounts, and a theater management admin dashboard.",
      vi: "Nền tảng đặt vé xem phim hiện đại với tính năng chọn ghế trực quan, đặt combo bắp nước, xác thực JWT và bảng điều khiển quản trị rạp phim.",
    },
    objectives: [
      {
        en: "Provide a fast, clear booking flow from movie showtime selection to seat checkout.",
        vi: "Tạo luồng đặt vé nhanh gọn từ chọn suất chiếu, chọn ghế đến thanh toán.",
      },
    ],
    features: [
      {
        en: "Interactive theater seat map with real-time availability indicators.",
        vi: "Sơ đồ ghế rạp chiếu phim tương tác trực quan.",
      },
      {
        en: "Combo management and JWT-secured user & admin routes.",
        vi: "Quản lý combo đồ ăn và bảo vệ định tuyến bằng JWT.",
      },
    ],
    architecture: {
      en: "Next.js 14 frontend with Node.js REST API and MongoDB persistence.",
      vi: "Frontend Next.js 14 kết nối Node.js REST API và cơ sở dữ liệu MongoDB.",
    },
    challenges: [
      {
        challenge: {
          en: "Preventing double-booking of the same seat during concurrent checkouts.",
          vi: "Tránh đặt trùng cùng một ghế khi nhiều người dùng thao tác đồng thời.",
        },
        solution: {
          en: "Validated seat availability server-side at booking confirmation before committing the order.",
          vi: "Kiểm tra trạng thái ghế ở phía server ngay trước khi xác nhận giao dịch.",
        },
      },
    ],
  },
  {
    slug: "basic-platformer",
    code: "QUEST-005",
    title: "Basic Platformer",
    subtitle: {
      en: "2D Unity Platformer Prototype with Responsive Physics",
      vi: "Game 2D Platformer Unity Tập Trung Vật Lý & Animation",
    },
    category: "game",
    tags: ["Unity", "C#", "2D Physics", "Animation", "WebGL"],
    status: "prototype",
    featured: false,
    image: "/images/projects/2DPlatForm.png",
    demoUrl: "https://lkkun.itch.io/bunny-adventure",
    githubUrl: "https://github.com/minquan-kun/2d_platformer",
    role: {
      en: "Solo Game Developer",
      vi: "Lập trình viên Game (Cá nhân)",
    },
    overview: {
      en: "A foundational 2D platformer built in Unity and C#, focusing on tight character movement, double-jump mechanics, health/life systems, and smooth animation state transitions, playable directly in the browser via WebGL.",
      vi: "Tựa game 2D Platformer cơ bản phát triển bằng Unity và C#, tập trung vào cảm giác điều khiển nhân vật, cơ chế double jump, hệ thống mạng sống và animation mượt mà trên nền tảng WebGL.",
    },
    objectives: [
      {
        en: "Master Unity 2D RigidBody physics, ground detection, and Animator state machines.",
        vi: "Làm chủ vật lý 2D RigidBody, kiểm tra tiếp đất và Animator state machine trong Unity.",
      },
    ],
    features: [
      {
        en: "Responsive movement with double-jump mechanics.",
        vi: "Điều khiển linh hoạt với cơ chế nhảy kép (double jump).",
      },
      {
        en: "Health & respawn system with animated character states.",
        vi: "Hệ thống máu, hồi sinh và chuyển trạng thái animation.",
      },
    ],
    architecture: {
      en: "Modular C# MonoBehaviour controllers separating input handling, 2D physics movement, and animation triggers.",
      vi: "Cấu trúc script C# tách biệt giữa xử lý input, vật lý di chuyển và điều khiển animation.",
    },
    challenges: [
      {
        challenge: {
          en: "Making jump arcs feel crisp rather than floaty in 2D physics.",
          vi: "Tinh chỉnh độ nảy và trọng lực để nhân vật nhảy gọn, không bị lơ lửng.",
        },
        solution: {
          en: "Adjusted gravity scale multipliers during fall phases and tuned ground-check colliders.",
          vi: "Điều chỉnh hệ số trọng lực khi rơi và tối ưu collider kiểm tra chạm đất.",
        },
      },
    ],
  },
  {
    slug: "usagimon",
    code: "QUEST-006",
    title: "UsagiMon",
    subtitle: {
      en: "2D Turn-Based RPG Built from Scratch with Python & OpenGL",
      vi: "Game Nhập Vai 2D Tự Xây Dựng Từ Đầu Bằng Python & OpenGL",
    },
    category: "game",
    tags: ["Python", "OpenGL", "2D RPG", "Turn-Based Combat"],
    status: "prototype",
    featured: false,
    image: "/images/projects/UsagiMon.png",
    githubUrl: "https://github.com/MinQuan-kun/GamebyOpenGL.git",
    role: {
      en: "Game & Graphics Programmer",
      vi: "Lập trình viên Game & Đồ họa",
    },
    overview: {
      en: "A 2D role-playing game built without a commercial game engine, using Python and OpenGL for custom sprite rendering, overworld map exploration, turn-based battles, and audio playback.",
      vi: "Tựa game nhập vai 2D được lập trình từ đầu không qua engine thương mại, sử dụng Python và thư viện OpenGL để xử lý render đồ họa, khám phá bản đồ, chiến đấu theo lượt và âm thanh.",
    },
    objectives: [
      {
        en: "Understand low-level 2D rendering pipelines, game loops, and state management without an engine.",
        vi: "Hiểu sâu quy trình render 2D, game loop và quản lý trạng thái ở mức thấp.",
      },
    ],
    features: [
      {
        en: "Custom OpenGL texture & sprite rendering loop.",
        vi: "Vòng lặp render sprite và texture tự viết bằng OpenGL.",
      },
      {
        en: "Overworld exploration transitioning into turn-based combat.",
        vi: "Khám phá bản đồ và chuyển cảnh sang chiến đấu theo lượt.",
      },
    ],
    architecture: {
      en: "Custom Python game loop managing scene states (overworld, battle, menu) and OpenGL draw calls.",
      vi: "Game loop Python tự quản lý các scene (bản đồ, chiến đấu, menu) và lệnh vẽ OpenGL.",
    },
    challenges: [
      {
        challenge: {
          en: "Managing frame-rate-independent movement and texture memory cleanly in raw OpenGL.",
          vi: "Đồng bộ tốc độ di chuyển theo delta time và quản lý texture trong OpenGL thuần.",
        },
        solution: {
          en: "Cached loaded textures at initialization and normalized movement updates with frame delta time.",
          vi: "Cache texture ngay khi khởi tạo và chuẩn hóa cập nhật vị trí theo delta time.",
        },
      },
    ],
  },
  {
    slug: "manager-app",
    code: "QUEST-007",
    title: "Manager App",
    subtitle: {
      en: "Electron Desktop Application for Document & Task Progress Tracking",
      vi: "Ứng Dụng Desktop Electron Quản Lý Tiến Độ Công Việc & Văn Bản",
    },
    category: "app",
    tags: ["Electron", "React", "Node.js", "MongoDB", "RBAC"],
    status: "completed",
    featured: false,
    image: "/images/projects/QuanLyTienDo.png",
    demoUrl: "https://github.com/MinQuan-kun/QuanLyTienDo-Desktop/releases",
    githubUrl: "https://github.com/minquan-kun/quanlytiendo-desktop",
    role: {
      en: "Desktop & Full-Stack Developer",
      vi: "Lập trình viên Desktop & Full-Stack",
    },
    overview: {
      en: "A cross-platform desktop application built with Electron and React for tracking document workflows and task progress, featuring strict role-based access control (RBAC) and detailed update history logs.",
      vi: "Ứng dụng Desktop đa nền tảng xây dựng bằng Electron và React giúp theo dõi tiến độ công việc và văn bản, tích hợp phân quyền chặt chẽ (RBAC) và nhật ký lịch sử cập nhật chi tiết.",
    },
    objectives: [
      {
        en: "Centralize document tracking and audit logs in a responsive desktop client.",
        vi: "Tập trung hóa quy trình theo dõi văn bản và lịch sử chỉnh sửa trên ứng dụng desktop.",
      },
    ],
    features: [
      {
        en: "Role-Based Access Control (RBAC) for staff and administrators.",
        vi: "Phân quyền người dùng chặt chẽ theo vai trò (RBAC).",
      },
      {
        en: "Detailed revision history and document status timeline.",
        vi: "Lưu trữ lịch sử cập nhật và trạng thái xử lý tài liệu.",
      },
    ],
    architecture: {
      en: "Electron desktop shell hosting a React UI connected to a Node.js + MongoDB backend.",
      vi: "Ứng dụng Electron chạy giao diện React, kết nối với backend Node.js và MongoDB.",
    },
    challenges: [
      {
        challenge: {
          en: "Packaging the desktop release smoothly with environment configuration.",
          vi: "Đóng gói bản cài đặt desktop ổn định cùng cấu hình kết nối API.",
        },
        solution: {
          en: "Configured Electron Builder releases with clean IPC separation between main and renderer processes.",
          vi: "Cấu hình Electron Builder và tách biệt rõ main/renderer process qua IPC.",
        },
      },
    ],
  },
  {
    slug: "mikupix",
    code: "QUEST-008",
    title: "MikuPix",
    subtitle: {
      en: "Canva-Style Aesthetic Intro Board Creator",
      vi: "Ứng Dụng Tạo Bảng Giới Thiệu Cá Nhân Phong Cách Canva",
    },
    category: "web",
    tags: ["Vanilla JS", "HTML5 / CSS3", "html2canvas", "Glassmorphism"],
    status: "completed",
    featured: false,
    image: "/images/projects/MikuPix.png",
    demoUrl: "https://minquan-kun.github.io/MikuPix/",
    githubUrl: "https://github.com/minquan-kun/MikuPix",
    role: {
      en: "Frontend Developer & UI Designer",
      vi: "Lập trình viên Frontend & Thiết kế UI",
    },
    overview: {
      en: "A lightweight static web app for creating and customizing aesthetic intro boards with drag-and-drop image panning, color filters, and crisp PNG exports via html2canvas.",
      vi: "Ứng dụng web tĩnh nhẹ giúp thiết kế bảng giới thiệu bản thân thẩm mỹ với thao tác kéo thả ảnh, bộ lọc màu và xuất ảnh PNG sắc nét bằng html2canvas.",
    },
    objectives: [
      {
        en: "Build a zero-backend creative tool that runs smoothly in any browser.",
        vi: "Xây dựng công cụ sáng tạo chạy hoàn toàn phía trình duyệt không cần backend.",
      },
    ],
    features: [
      {
        en: "Drag-and-drop image positioning and custom color filter presets.",
        vi: "Kéo thả căn chỉnh ảnh và bộ lọc màu tùy biến.",
      },
      {
        en: "High-resolution client-side image export.",
        vi: "Xuất ảnh độ phân giải cao trực tiếp trên trình duyệt.",
      },
    ],
    architecture: {
      en: "Pure HTML5, CSS3, and modular Vanilla JS utilizing html2canvas for DOM-to-image rendering.",
      vi: "HTML5, CSS3 và Vanilla JS thuần kết hợp thư viện html2canvas.",
    },
    challenges: [
      {
        challenge: {
          en: "Ensuring exported images match the on-screen glassmorphic layout accurately.",
          vi: "Đảm bảo ảnh xuất ra khớp chính xác với bố cục hiển thị trên màn hình.",
        },
        solution: {
          en: "Normalized canvas scaling and preloaded assets before invoking html2canvas.",
          vi: "Chuẩn hóa tỷ lệ scale và đảm bảo ảnh tải xong trước khi render html2canvas.",
        },
      },
    ],
  },
];

export const GAME_PROTOTYPES: GamePrototype[] = [
  {
    id: "basic-platformer",
    slug: "basic-platformer",
    title: "Basic Platformer",
    status: "prototype",
    engine: "Unity",
    language: "C#",
    role: {
      en: "Gameplay & Physics Programmer",
      vi: "Lập trình Gameplay & Vật lý",
    },
    description: {
      en: "A 2D action platformer prototype built to refine character feel, coyote-time/double-jump physics, health systems, and smooth sprite animations—deployed live as a playable WebGL build.",
      vi: "Bản thử nghiệm game 2D Platformer tập trung tối ưu cảm giác điều khiển, vật lý nhảy kép, hệ thống máu và chuyển động nhân vật mượt mà — đã xuất bản chơi thử trực tiếp trên WebGL.",
    },
    mechanics: [
      {
        en: "2D RigidBody movement & double-jump control",
        vi: "Di chuyển vật lý 2D & cơ chế nhảy kép",
      },
      {
        en: "Animator state machine for idle, run, jump, and hurt states",
        vi: "Animator state machine cho các trạng thái di chuyển",
      },
      {
        en: "Health & respawn loop with hazard collision",
        vi: "Hệ thống máu, va chạm chướng ngại và hồi sinh",
      },
    ],
    image: "/images/projects/2DPlatForm.png",
    demoUrl: "https://lkkun.itch.io/bunny-adventure",
    githubUrl: "https://github.com/minquan-kun/2d_platformer",
  },
  {
    id: "usagimon",
    slug: "usagimon",
    title: "UsagiMon RPG",
    status: "prototype",
    engine: "OpenGL (Custom Loop)",
    language: "Python",
    role: {
      en: "Engine & Gameplay Programmer",
      vi: "Lập trình Đồ họa & Gameplay",
    },
    description: {
      en: "A 2D RPG experiment written from scratch in Python and OpenGL—featuring custom sprite rendering, overworld exploration, turn-based combat encounters, and audio integration.",
      vi: "Dự án thử nghiệm RPG 2D viết hoàn toàn bằng Python và OpenGL — gồm hệ thống render sprite tự xây dựng, khám phá bản đồ, chiến đấu theo lượt và âm thanh.",
    },
    mechanics: [
      {
        en: "Custom OpenGL 2D sprite & tilemap rendering",
        vi: "Render sprite 2D và bản đồ bằng OpenGL",
      },
      {
        en: "Turn-based battle state machine",
        vi: "Cơ chế chiến đấu theo lượt (turn-based)",
      },
      {
        en: "Overworld exploration & encounter triggers",
        vi: "Khám phá bản đồ và kích hoạt trận đấu",
      },
    ],
    image: "/images/projects/UsagiMon.png",
    githubUrl: "https://github.com/MinQuan-kun/GamebyOpenGL.git",
  },
];

export const JOURNEY_ENTRIES: JourneyEntry[] = [
  {
    id: "hcmue",
    period: "2023 – 2027",
    type: "education",
    title: {
      en: "B.Sc. in Information Technology (Junior · GPA 3.4)",
      vi: "Cử nhân Công nghệ Thông tin (Năm 3 · GPA 3.4)",
    },
    organization: {
      en: "Ho Chi Minh City University of Education (HCMUE)",
      vi: "Trường Đại học Sư phạm TP. Hồ Chí Minh (HCMUE)",
    },
    role: {
      en: "Undergraduate Student",
      vi: "Sinh viên Chính quy",
    },
    summary: {
      en: "Focusing on software engineering, web & desktop application architecture, databases, and computer graphics.",
      vi: "Tập trung vào kỹ thuật phần mềm, kiến trúc ứng dụng web & desktop, cơ sở dữ liệu và đồ họa máy tính.",
    },
    highlights: [
      {
        en: "Maintained a 3.4 GPA while building full-stack team and solo projects.",
        vi: "Duy trì GPA 3.4 song song với việc xây dựng các dự án full-stack cá nhân và nhóm.",
      },
      {
        en: "Completed Google UX Design and Unity Essentials certifications.",
        vi: "Hoàn thành các chứng chỉ Google UX Design và Unity Essentials.",
      },
    ],
    technologies: ["C++", "C#", "Python", "TypeScript", "SQL Server"],
  },
  {
    id: "tnu-paper",
    period: "06 / 2025",
    type: "research",
    title: {
      en: "Published Research: Image Captioning with Knowledge Graphs & Deep Learning",
      vi: "Công bố Bài báo Khoa học: Mô tả Hình ảnh kết hợp Đồ thị Tri thức & Học sâu",
    },
    organization: {
      en: "TNU Journal of Science & Technology",
      vi: "Tạp chí Khoa học & Công nghệ — Đại học Thái Nguyên",
    },
    role: {
      en: "Co-Author / Student Researcher",
      vi: "Đồng tác giả / Nghiên cứu sinh viên",
    },
    summary: {
      en: "Co-authored and published a peer-reviewed paper integrating Knowledge Graphs with Deep Learning for improved image captioning.",
      vi: "Đồng tác giả bài báo khoa học về mô hình mô tả hình ảnh kết hợp đồ thị tri thức và mạng học sâu (DOI: 10.34238/tnu-jst.12614).",
    },
    highlights: [
      {
        en: "Published June 27, 2025 — DOI: 10.34238/tnu-jst.12614.",
        vi: "Xuất bản ngày 27/06/2025 — DOI: 10.34238/tnu-jst.12614.",
      },
    ],
    technologies: ["Python", "Deep Learning", "Knowledge Graphs"],
  },
  {
    id: "nckh-award",
    period: "2023 – 2024",
    type: "research",
    title: {
      en: "Third Prize — Student Scientific Research Award",
      vi: "Giải Ba — Nghiên cứu Khoa học Sinh viên",
    },
    organization: {
      en: "Ho Chi Minh City University of Education (HCMUE)",
      vi: "Trường Đại học Sư phạm TP. Hồ Chí Minh (HCMUE)",
    },
    role: {
      en: "Student Researcher",
      vi: "Sinh viên Nghiên cứu",
    },
    summary: {
      en: "Awarded Third Prize in the 2023–2024 university-level Student Scientific Research competition.",
      vi: "Đạt Giải Ba hội thi Nghiên cứu Khoa học Sinh viên cấp trường năm học 2023–2024.",
    },
    highlights: [
      {
        en: "Recognized for applied research methodology and technical execution.",
        vi: "Được ghi nhận về phương pháp nghiên cứu ứng dụng và triển khai kỹ thuật.",
      },
    ],
    technologies: ["Research", "AI / ML", "Technical Writing"],
  },
  {
    id: "fullstack-builds",
    period: "2024 – 2026",
    type: "project",
    title: {
      en: "Full-Stack Web, Desktop & Game Engineering Builds",
      vi: "Phát triển Hệ thống Full-Stack, Desktop & Game",
    },
    organization: {
      en: "Independent & Team Projects",
      vi: "Dự án Cá nhân & Nhóm",
    },
    role: {
      en: "Full-Stack & Game Developer",
      vi: "Lập trình viên Full-Stack & Game",
    },
    summary: {
      en: "Delivered deployed web applications (CyberOps Manager, RoadMap GameDev, Mirai Store, Ciname Galyxa), an Electron desktop app, and Unity/OpenGL game prototypes.",
      vi: "Triển khai các ứng dụng web thực tế (CyberOps Manager, RoadMap GameDev, Mirai Store, Ciname Galyxa), ứng dụng Electron và các bản game Unity/OpenGL.",
    },
    highlights: [
      {
        en: "Integrated real-time WebSockets, Gemini AI, payment gateways, and RBAC.",
        vi: "Tích hợp WebSocket thời gian thực, Gemini AI, cổng thanh toán và phân quyền RBAC.",
      },
    ],
    technologies: ["Next.js", "React", "Node.js", "Laravel", "Unity", "Docker"],
  },
];

export const ACHIEVEMENTS: AchievementItem[] = [
  {
    id: "paper-2025",
    title: {
      en: "An Image Captioning Model Integrating Knowledge Graphs and Deep Learning",
      vi: "Một mô hình mô tả hình ảnh kết hợp Đồ thị tri thức và Mạng học sâu",
    },
    organization: {
      en: "TNU Journal of Science & Technology",
      vi: "Tạp chí Khoa học & Công nghệ ĐH Thái Nguyên",
    },
    date: "27/06/2025",
    description: {
      en: "Peer-reviewed scientific publication exploring knowledge-graph-enhanced image captioning.",
      vi: "Bài báo khoa học nghiên cứu kết hợp đồ thị tri thức vào bài toán mô tả hình ảnh.",
    },
    badge: "RESEARCH PAPER",
    link: "https://doi.org/10.34238/tnu-jst.12614",
    linkType: "doi",
  },
  {
    id: "nckh-2024",
    title: {
      en: "Third Prize — Student Scientific Research (2023–2024)",
      vi: "Giải Ba — Nghiên cứu Khoa học Sinh viên (2023–2024)",
    },
    organization: {
      en: "Ho Chi Minh City University of Education (HCMUE)",
      vi: "Trường Đại học Sư phạm TP. Hồ Chí Minh",
    },
    date: "2024",
    description: {
      en: "University-level recognition for student scientific research and technical implementation.",
      vi: "Giải thưởng Nghiên cứu Khoa học Sinh viên cấp trường năm học 2023–2024.",
    },
    badge: "ACADEMIC AWARD",
    image: "/images/achievements/nckh.jpg",
  },
];

export const CERTIFICATES: CertificateItem[] = [
  {
    id: "cer-ux",
    name: "Google UX Design",
    issuer: "Google / Coursera",
    image: "/images/certificates/Cer5.jpeg",
    url: "https://coursera.org/share/04ebb1731449729f5697c82f879a91fd",
  },
  {
    id: "cer-unity",
    name: "Unity Essentials",
    issuer: "Unity Learn",
    image: "/images/certificates/Cer6.png",
    url: "https://learn.unity.com/u/686cb1f7edbc2a1fdf67f208",
  },
  {
    id: "cer-arcade",
    name: "AI Boost Bites: Create Your Own Retro Arcade Game",
    issuer: "Google Cloud Skills Boost",
    image: "/images/certificates/Cer3.png",
    url: "https://www.skills.google/public_profiles/cd7a7f81-ee20-4667-8521-06596ab35885/badges/23294724",
  },
  {
    id: "cer-gemini",
    name: "AI Boost Bites: Presentation Scripts with Gemini",
    issuer: "Google Cloud Skills Boost",
    image: "/images/certificates/Cer2.png",
    url: "https://www.skills.google/public_profiles/cd7a7f81-ee20-4667-8521-06596ab35885/badges/23295000",
  },
  {
    id: "cer-strategy",
    name: "AI Boost Bites: Poke Holes in Your Strategy",
    issuer: "Google Cloud Skills Boost",
    image: "/images/certificates/Cer1.png",
    url: "https://www.skills.google/public_profiles/cd7a7f81-ee20-4667-8521-06596ab35885/badges/23295042",
  },
  {
    id: "cer-appsheet",
    name: "Building No-Code Apps with AppSheet: Foundations",
    issuer: "Google Cloud Skills Boost",
    image: "/images/certificates/Cer4.png",
    url: "https://www.skills.google/public_profiles/cd7a7f81-ee20-4667-8521-06596ab35885/badges/5485572",
  },
];
