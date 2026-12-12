function emailActivo() {
  return !!(
    process.env.EMAILJS_SERVICE_ID &&
    process.env.EMAILJS_TEMPLATE_ID &&
    process.env.EMAILJS_PUBLIC_KEY
  );
}

function escapeHtml(value) {
  const mapa = {
    '&': String.fromCharCode(38, 97, 109, 112, 59),
    '<': String.fromCharCode(38, 108, 116, 59),
    '>': String.fromCharCode(38, 103, 116, 59),
    '"': String.fromCharCode(38, 113, 117, 111, 116, 59),
    "'": String.fromCharCode(38, 35, 48, 51, 57, 59)
  };
  return String(value ?? '').replace(/[&<>"']/g, (m) => mapa[m]);
}

function htmlBase({ titulo, cuerpo }) {
  return `
    <div style="font-family:Arial,sans-serif;background:#0f0b18;color:#f4efff;padding:24px;">
      <div style="max-width:580px;margin:auto;background:#181225;border:1px solid rgba(180,130,220,.25);border-radius:18px;padding:24px;">
        <h1 style="margin:0 0 12px;font-size:24px;color:#f4efff;">
          ${escapeHtml(titulo)}
        </h1>

        <div style="font-size:15px;line-height:1.7;color:#d8cfee;">
          ${cuerpo}
        </div>

        <hr style="border:none;border-top:1px solid rgba(255,255,255,.08);margin:22px 0;">

        <p style="font-size:12px;color:#8f83a8;margin:0;">
          SIGA — Sistema Integral de Gestión de Amor
        </p>
      </div>
    </div>
  `;
}

async function enviarEmail({ to, to_name, subject, title, html, text, message }) {
  if (!emailActivo()) {
    console.warn('EmailJS desactivado: faltan EMAILJS_SERVICE_ID, EMAILJS_TEMPLATE_ID o EMAILJS_PUBLIC_KEY en .env');
    return {
      ok: false,
      skipped: true,
      reason: 'Faltan variables de entorno de EmailJS'
    };
  }

  const destinatario = to || process.env.EMAIL_TO || 'jhoelfrancoticonacondori@gmail.com';
  const cuerpoTexto = message || text || (html ? html.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim() : '');

  const payload = {
    service_id: process.env.EMAILJS_SERVICE_ID,
    template_id: process.env.EMAILJS_TEMPLATE_ID,
    user_id: process.env.EMAILJS_PUBLIC_KEY,
    accessToken: process.env.EMAILJS_PRIVATE_KEY || undefined,
    template_params: {
      to_email: destinatario,
      email: destinatario,
      to_name: to_name || 'Usuario SIGA',
      name: to_name || 'Usuario SIGA',
      from_name: 'SIGA - PAUSE',
      subject: subject || title || 'Notificación SIGA',
      title: title || subject || 'Notificación SIGA',
      message: cuerpoTexto,
      time: new Date().toLocaleString('es-BO', { timeZone: 'America/La_Paz' })
    }
  };

  try {
    const response = await fetch('https://api.emailjs.com/api/v1.0/email/send', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify(payload)
    });

    const responseText = await response.text();

    if (!response.ok) {
      throw new Error(`EmailJS HTTP ${response.status}: ${responseText}`);
    }

    console.log('✅ EMAIL ENVIADO POR EMAILJS A:', destinatario);

    return {
      ok: true,
      result: responseText
    };
  } catch (err) {
    console.error('❌ Error enviando email con EmailJS:', err.message);
    return {
      ok: false,
      error: err.message
    };
  }
}

async function registrarNotificacionSiNoExiste(pool, {
  tipo,
  clave,
  usuario_id = null,
  enviado_a = null,
  asunto = null
}) {
  try {
    const [existe] = await pool.query(
      `SELECT id FROM email_notificaciones WHERE clave = ? LIMIT 1`,
      [clave]
    );

    if (existe.length) {
      return { nuevo: false };
    }

    await pool.query(
      `INSERT INTO email_notificaciones
        (tipo, clave, usuario_id, enviado_a, asunto)
       VALUES (?, ?, ?, ?, ?)`,
      [tipo, clave, usuario_id, enviado_a, asunto]
    );

    return { nuevo: true };
  } catch (err) {
    console.error('Error registrando notificación:', err);
    return { nuevo: false, error: err.message };
  }
}

module.exports = {
  enviarEmail,
  registrarNotificacionSiNoExiste,
  htmlBase,
  escapeHtml
};