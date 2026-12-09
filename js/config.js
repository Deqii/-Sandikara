export const config = {
  contacts: {
    workingHours: "Senin–Jumat",
    email: "halo@sandikara.com",
    whatsapp: "+62 812 3456 7890",
  },
  processDurations: ["1 minggu", "2 minggu", "3 minggu", "1 minggu"],
  faqAnswers: [
    "Ya, konsultasi awal sepenuhnya gratis. Kami akan mendengarkan kebutuhan Anda, memberi masukan awal, dan menyusun estimasi tanpa biaya atau kewajiban.",
    "Biaya bergantung pada lingkup pekerjaan, jumlah fitur, dan tingkat kerumitan. Setelah konsultasi, kami mengirimkan estimasi rinci sehingga Anda bisa menilai sebelum mulai.",
    "Durasi menyesuaikan ukuran proyek. Website profil biasanya beberapa minggu, sedangkan aplikasi dengan banyak fitur bisa beberapa bulan. Estimasi pasti kami sampaikan setelah lingkup disepakati.",
    "Setelah pelunasan, seluruh kode sumber dan desain menjadi milik Anda. Kami juga menyerahkan dokumentasi agar mudah dikelola atau dikembangkan lebih lanjut.",
    "Ya. Kami menyediakan masa dukungan dan perawatan setelah peluncuran, mulai dari perbaikan bug sampai pemantauan berkala. Detailnya disepakati di awal proyek.",
    "Pembayaran dilakukan bertahap mengikuti tahapan proyek, umumnya uang muka di awal dan pelunasan saat proyek selesai. Rincian jadwal pembayaran tercantum dalam penawaran.",
    "Revisi wajar sudah termasuk di setiap tahap. Kami membahas perubahan bersama agar tetap sesuai tujuan proyek, dan revisi di luar lingkup awal akan diestimasi terpisah.",
    "Tidak perlu. Kami menjelaskan setiap keputusan dengan bahasa yang mudah dipahami dan menyediakan progres yang selalu terlihat, sehingga Anda tetap memegang kendali tanpa harus paham teknis.",
  ],
};

const contactHref = {
  email: (value) => `mailto:${value}`,
  whatsapp: (value) => `https://wa.me/${value.replace(/\D/g, "")}`,
};

export function applyConfig(root = document) {
  root.querySelectorAll("[data-config]").forEach((el) => {
    const key = el.dataset.config;
    const value = config.contacts[key];
    if (value === undefined) return;
    el.textContent = value;
    if (el.tagName === "A" && contactHref[key]) {
      el.setAttribute("href", contactHref[key](value));
    }
  });

  root.querySelectorAll("[data-duration]").forEach((el) => {
    const index = Number(el.dataset.duration);
    const value = config.processDurations[index];
    if (value !== undefined) el.textContent = value;
  });
}
