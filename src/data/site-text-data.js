/* ==========================================================================
   site-text-data.js — Semua "kata-kata" situs
   --------------------------------------------------------------------------
   DIKELOLA LANGSUNG DI KODE ini (bukan dari panel admin). Teks yang diatur
   di sini (tanpa edit HTML):
     - Notifikasi & teks pencarian di navbar (semua halaman)
     - Hero (judul + deskripsi) halaman utama index.html — termasuk `slides`
       (LIST/GRID teks hero PER FOTO: array { title, desc } baris ke-N
       mengganti teks slide ke-N)
     - Modal "More Info" di index.html
     - Judul modal Play di index.html
     - Halaman play.html (judul + paragraf)
     - Hero (judul + deskripsi) newsandpopular.html & mylist.html — termasuk
       `slides` (teks hero per foto, sama seperti index)

   Aturan: halaman memakai nilai dari file ini; bila field kosong, halaman
   memakai teks bawaan (fallback) yang ada di HTML-nya.
   ========================================================================== */

window.SITE_TEXT = {

    /* ===== Navbar: teks pencarian + notifikasi (semua halaman) ===== */
    searchNotification: "Gada Siapa Siapa Kecuali Aku ~R",

    notifications: [
        "Semakin Hari Semakin Cantik Sih Kamu",
        "Aku Cemburu Kamu Post Foto Nanti Ada Yang Suka Kamu",
        "I Love You Hehe >3"
    ],

    /* ===== Halaman Utama (index.html) ===== */
    index: {
        heroTitle: "Bagaimana Caranya Memilikimu Secara Sempurna? Aku Sudah Capek Menjadi Pengagummu.",
        heroDesc: "Beginilah Cara Rouf, Seseorang Yang Mungkin Tak Pernah Kamu Sadari, Mengungkapkan Kekagumannya Dari kejauhan, Aku Telah Melihat Cahayamu Bersinar, Berharap Suatu Hari Nanti Kamu Akan Menyadarinya. Tapi untuk saat ini, Beginilah Cara Rouf Mengungkapkan Perasaan Yang Sebenarnya. I Love You >3",
        moreInfoTitle: "Tentang Dia",
        moreInfoParagraphs: [
            "Dia adalah sosok yang penuh keajaiban, seorang wanita yang mampu mengubah hari-hariku menjadi berwarna hanya dengan satu senyum. Setiap detail tentangnya adalah keindahan yang tak tergantikan.",
            "Kecantikannya bukan hanya dari luar, tetapi juga dari dalam hatinya yang lembut dan penuh kasih. Dia memiliki aura yang membuat setiap orang di sekitarnya merasa nyaman dan istimewa.",
            "Matanya memancarkan cahaya kebijaksanaan, senyumnya menenangkan jiwa, dan kehadirannya selalu menjadi alasan untukku bersyukur setiap hari. Dia adalah definisi sempurna dari sebuah keindahan yang sesungguhan.",
            "I Love You More Than Words Can Say ❤️"
        ],
        playTitle: "I Love You >3",
        slides: [
            { title: "Bagaimana Caranya Memilikimu Secara Sempurna? Aku Sudah Capek Menjadi Pengagummu.", desc: "Beginilah Cara Rouf, Seseorang Yang Mungkin Tak Pernah Kamu Sadari, Mengungkapkan Kekagumannya Dari kejauhan, Aku Telah Melihat Cahayamu Bersinar, Berharap Suatu Hari Nanti Kamu Akan Menyadarinya. Tapi untuk saat ini, Beginilah Cara Rouf Mengungkapkan Perasaan Yang Sebenarnya. I Love You >3" },
            { title: "Dari Jauh Aku Menjagamu", desc: "Setiap senyummu adalah alasan. Aku hanya bisa memperhatikan dari kejauhan, berharap suatu hari nanti kamu menyadari bahwa kamu selalu istimewa." },
            { title: "Cahayamu, Lengkapkan Hariku", desc: "Ada kehangatan yang tak bisa kujelaskan setiap kali kamu hadir. Hari-hariku terasa lebih ringan hanya dengan melihatmu bahagia." },
            { title: "Kisah yang Tak Terucap", desc: "Banyak hal ingin kuucapkan, tapi takut mengganggu. Maka kubiarkan waktu yang berbicara, dan hatiku yang terus berharap." },
            { title: "Untukmu yang Selalu Kuagumi", desc: "Kamu tidak pernah tahu, tapi setiap detil tentangmu kusimpan rapi. Senyum, tawa, dan caramu menjalani hari—semuanya berharga." },
            { title: "Sepucuk Rasa dari Jauh", desc: "Bukan untuk diperhatikan, hanya ingin kamu tahu bahwa ada seseorang yang diam-diam menyimpan doa terbaik untukmu setiap malam." },
            { title: "Hari Ini, Aku Pilih Berani", desc: "Cukup lama aku hanya menonton dari jauh. Kini saatnya aku melangkah, menyampaikan rasa yang selama ini kupendam." },
            { title: "Senja yang Menemaniku", desc: "Setiap senja mengingatkanku pada caramu tersenyum. Perlahan, aku belajar bahwa cinta tidak harus selalu diucapkan." },
            { title: "Waktu Berbicara", desc: "Ada hal-hal yang tidak bisa dipaksakan. Aku membiarkan waktu yang menjawab, dan hatiku yang terus berdoa untukmu." },
            { title: "Rindu dalam Diam", desc: "Rindu tidak selalu tentang bertemu. Kadang cukup dengan tahu kamu baik-baik saja, dan hatiku tenang." },
            { title: "Sekadar Mengagumi", desc: "Tidak semua perasaan harus berbalas. Ada yang cukup dirasakan, dirawat, dan disimpan baik-baik di dalam hati." },
            { title: "Doa yang Tak Putus", desc: "Setiap malam kuselipkan namamu dalam doa. Semoga kamu selalu dilindungi, dimudahkan, dan dikelilingi orang-orang baik." },
            { title: "Bahagia yang Sederhana", desc: "Melihatmu tersenyum sudah cukup membuat hariku berarti. Terima kasih telah hadir dengan caramu yang sederhana namun indah." },
            { title: "Untuk Nanti", desc: "Jika suatu hari nanti kamu membaca ini, semoga kamu tahu: ada yang diam-diam menyayangimu lebih dari yang kamu kira." },
            { title: "I Love You", desc: "Tiga kata yang akhirnya berani kutulis. Terima kasih sudah menjadi bagian terindah dari ceritaku." }
        ]
    },

    /* ===== Halaman Play (play.html) ===== */
    play: {
        title: "I Love You >3",
        paragraphs: [
            "Hai, kamu...",
            "Mungkin kamu tidak mengenalku, atau mungkin juga tak pernah menyadari kehadiranku. Tapi dari kejauhan, aku telah mengagumi caramu berjalan dalam hidup, energimu yang tak pernah padam, dan bagaimana sinarmu menerangi banyak orang.",
            "Aku tidak ingin lagi hanya menjadi seseorang yang mengagumi dari jauh. Hari ini, di momen spesial ini, aku ingin mengatakan sesuatu yang sudah lama ada di hati—Aku suka kamu. Lebih dari sekadar kekaguman, lebih dari sekadar kata-kata. Aku ingin jadi bagian dari perjalananmu. Mau nggak, kamu jadi milikku?",
            "Dan satu hal lagi… aku tak ingin orang lain tahu tentang hubungan kita. Bukan karena alasan buruk, bukan karena aku ragu, tapi karena aku ingin ini hanya tentang kita—tanpa gangguan, tanpa tekanan, hanya aku dan kamu.",
            "✨ Dengan seluruh keberanian yang akhirnya terkumpul,",
            "Rouf."
        ]
    },

    /* ===== Hero News & Popular (newsandpopular.html) ===== */
    news: {
        heroTitle: "News & Popular",
        heroDesc: "Kisah Rouf untuk Nurul — dari mengagumi dari jauh, hingga berani mengungkapkan perasaan yang selama ini dipendam.",
        slides: [
            { title: "News & Popular", desc: "Kisah Rouf untuk Nurul — dari mengagumi dari jauh, hingga berani mengungkapkan perasaan yang selama ini dipendam." },
            { title: "Dari Jauh Aku Menjagamu", desc: "Setiap hari kuamati caramu menjalani hidup. Senyummu adalah alasan terbaik untuk terus berharap." },
            { title: "Cahayamu, Lengkapkan Hariku", desc: "Ada kehangatan yang tak bisa kujelaskan setiap kali kamu hadir. Hari-hariku terasa lebih ringan hanya dengan melihatmu bahagia." },
            { title: "Kisah yang Terus Berjalan", desc: "Setiap orang punya cerita. Yang paling indah adalah ketika cerita itu melibatkan kamu." }
        ]
    },

    /* ===== Hero My List (mylist.html) ===== */
    mylist: {
        heroTitle: "My List",
        heroDesc: "Kumpulan orang-orang spesial yang selalu mengisi hari-hariku dengan tawa dan kehangatan.",
        slides: [
            { title: "My List", desc: "Kumpulan orang-orang spesial yang selalu mengisi hari-hariku dengan tawa dan kehangatan." },
            { title: "Orang-Orang Istimewa", desc: "Mereka yang tak pernah lelah membuatku merasa cukup. Terima kasih sudah hadir." },
            { title: "Cerita yang Terus Berjalan", desc: "Setiap orang punya cerita. Yang paling indah adalah ketika cerita itu melibatkan kamu." }
        ]
    }
};
