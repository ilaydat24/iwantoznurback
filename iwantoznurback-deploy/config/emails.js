/*
 * The emails. Everything a reader sees is in this file, so wording and design can change
 * without touching the rest of the code.
 *
 * Each function receives the links it needs and returns { subject, text, html }.
 * `text` is the plain version every email must carry; `html` is the designed one.
 */

const shell = (lang, body, footer) => `<!doctype html>
<html lang="${lang}">
  <body style="margin:0;background:#000103;color:#f2efe8;font-family:Helvetica,Arial,sans-serif;">
    <div style="max-width:520px;margin:0 auto;padding:48px 28px;">
      <p style="margin:0 0 28px;font-size:13px;letter-spacing:.04em;color:#8d8f94;">I want Oznur back</p>
      ${body}
      <p style="margin:44px 0 0;font-size:12px;line-height:1.6;color:#6d7076;">${footer}</p>
    </div>
  </body>
</html>`;

const button = (url, label) =>
  `<p style="margin:28px 0 0;"><a href="${url}" style="display:inline-block;padding:12px 22px;border:1px solid #4dffa6;border-radius:999px;color:#4dffa6;text-decoration:none;font-size:15px;">${label}</a></p>`;

const heading = (text) => `<h1 style="margin:0 0 14px;font-size:28px;line-height:1.2;font-weight:300;">${text}</h1>`;
const para = (text) => `<p style="margin:0;font-size:16px;line-height:1.6;color:#c9c7c1;">${text}</p>`;

/* Sent straight after someone enters their address: one click confirms it. */
export const confirmation = {
  en: ({ confirmUrl }) => ({
    subject: 'Confirm your arrival notification',
    text: `You asked us to let you know when Öznur lands in Istanbul.\n\nConfirm here:\n${confirmUrl}\n\nIf this was not you, ignore this email and nothing more will be sent.`,
    html: shell(
      'en',
      heading('One step left') + para('You asked us to let you know when Öznur lands in Istanbul. Confirm, and you will get a single email at that moment.') + button(confirmUrl, 'Confirm'),
      'If this was not you, ignore this email and nothing more will be sent.',
    ),
  }),
  tr: ({ confirmUrl }) => ({
    subject: 'Varış bildirimini onayla',
    text: `Öznur İstanbul’a indiğinde haber almak istedin.\n\nBuradan onayla:\n${confirmUrl}\n\nBu sen değilsen bu e-postayı yok say; başka bir şey gönderilmeyecek.`,
    html: shell(
      'tr',
      heading('Tek adım kaldı') + para('Öznur İstanbul’a indiğinde haber almak istedin. Onayladığında, o anda tek bir e-posta alacaksın.') + button(confirmUrl, 'Onayla'),
      'Bu sen değilsen bu e-postayı yok say; başka bir şey gönderilmeyecek.',
    ),
  }),
  es: ({ confirmUrl }) => ({
    subject: 'Confirma tu aviso de llegada',
    text: `Pediste que te avisáramos cuando Öznur aterrice en Estambul.\n\nConfirma aquí:\n${confirmUrl}\n\nSi no fuiste tú, ignora este correo y no se enviará nada más.`,
    html: shell(
      'es',
      heading('Solo falta un paso') + para('Pediste que te avisáramos cuando Öznur aterrice en Estambul. Confirma y recibirás un único correo en ese momento.') + button(confirmUrl, 'Confirmar'),
      'Si no fuiste tú, ignora este correo y no se enviará nada más.',
    ),
  }),
};

/* The one email this is all for. Placeholder wording: change it freely before the day. */
export const arrival = {
  en: ({ siteUrl, unsubscribeUrl }) => ({
    subject: 'Landed in Istanbul',
    text: `Öznur has landed in Istanbul.\n\n${siteUrl}\n\nThis is the only email you will receive. To be removed anyway: ${unsubscribeUrl}`,
    html: shell(
      'en',
      heading('Landed in Istanbul') + para('She’s home. Thank you for counting down with us.') + button(siteUrl, 'See the journey'),
      `This is the only email you will receive. <a href="${unsubscribeUrl}" style="color:#8d8f94;">Remove my address</a>`,
    ),
  }),
  tr: ({ siteUrl, unsubscribeUrl }) => ({
    subject: 'İstanbul’a indi',
    text: `Öznur İstanbul’a indi.\n\n${siteUrl}\n\nAlacağın tek e-posta bu. Yine de adresini silmek için: ${unsubscribeUrl}`,
    html: shell(
      'tr',
      heading('İstanbul’a indi') + para('Öznur evine döndü. Bizimle birlikte günleri saydığın için teşekkürler.') + button(siteUrl, 'Yolculuğu gör'),
      `Alacağın tek e-posta bu. <a href="${unsubscribeUrl}" style="color:#8d8f94;">Adresimi sil</a>`,
    ),
  }),
  es: ({ siteUrl, unsubscribeUrl }) => ({
    subject: 'Aterrizó en Estambul',
    text: `Öznur ha aterrizado en Estambul.\n\n${siteUrl}\n\nEste es el único correo que recibirás. Para borrar tu dirección de todos modos: ${unsubscribeUrl}`,
    html: shell(
      'es',
      heading('Aterrizó en Estambul') + para('Ya está en casa. Gracias por contar los días con nosotros.') + button(siteUrl, 'Ver el viaje'),
      `Este es el único correo que recibirás. <a href="${unsubscribeUrl}" style="color:#8d8f94;">Borrar mi dirección</a>`,
    ),
  }),
};
