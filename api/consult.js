const REQUIRED = ["name", "contact", "service", "summary"];

const sanitize = (value) => (typeof value === "string" ? value.trim() : "");

function parseBody(body) {
  if (!body) return {};
  if (typeof body === "string") {
    try {
      return JSON.parse(body);
    } catch {
      return {};
    }
  }
  return body;
}

function validate(data) {
  const errors = {};
  if (data.name.length < 2) errors.name = "Nama minimal 2 karakter.";
  if (data.contact.length < 3)
    errors.contact = "Isi email atau nomor WhatsApp yang bisa dihubungi.";
  if (!data.service) errors.service = "Pilih jenis layanan.";
  if (data.summary.length < 10)
    errors.summary = "Ceritakan kebutuhan Anda minimal 10 karakter.";
  return errors;
}

export default function handler(request, response) {
  if (request.method !== "POST") {
    response.setHeader("Allow", "POST");
    response.status(405).json({
      ok: false,
      status: "method_not_allowed",
      message: "Gunakan metode POST untuk mengirim permintaan konsultasi.",
    });
    return;
  }

  const body = parseBody(request.body);
  const data = {};
  REQUIRED.concat("budget").forEach((field) => {
    data[field] = sanitize(body[field]);
  });

  const errors = validate(data);
  if (Object.keys(errors).length > 0) {
    response.status(400).json({
      ok: false,
      status: "invalid",
      message: "Beberapa isian belum lengkap atau tidak valid.",
      errors,
    });
    return;
  }

  response.status(200).json({
    ok: true,
    status: "received",
    message:
      "Terima kasih! Permintaan konsultasi Anda sudah kami terima dan akan ditindaklanjuti.",
    submission: {
      id: crypto.randomUUID(),
      receivedAt: new Date().toISOString(),
      name: data.name,
      service: data.service,
    },
  });
}
