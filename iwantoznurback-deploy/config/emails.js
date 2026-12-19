/* Personalized email designs, using the supplied original HTML and JPEGs. */
import site from './site.js';
const copy = {
  "_about": "Every word of both emails, plus the sample values the previews use. English only. Text in double curly braces inside a string (for example {{CITY}}) is filled from the other values here.",
  "shared": {
    "BRAND_NAME": "I want Oznur back",
    "DEPART_CODE": "GRU",
    "DEPART_TIME": "16:25",
    "ARRIVE_CODE": "IST",
    "ARRIVE_TIME": "11:15",
    "LANDED_TIME": "11:15"
  },
  "en": {
    "LANG": "en",
    "CITY": "Istanbul",
    "DEPART_DATE": "30 Apr 2027",
    "ARRIVE_DATE": "1 May 2027",
    "request": {
      "SUBJECT": "Your name is under consideration",
      "PREHEADER": "There is nothing more to do.",
      "HEADER_NOTE": "Request received",
      "HERO_ALT": "South America at night, drawn by its city lights, with a pale dotted green trail winding through dozens of places.",
      "KICKER": "Thank you for your interest.",
      "HEADLINE": "Your name is under consideration.",
      "BODY": "There is nothing more to do. If you are meant to know, you will.",
      "FOOTER_REASON": "You are getting this because this address was entered at {{SITE_HOST}}. If that was not you, ignore it.",
      "FOOTER_LINK_LABEL": "Remove my address",
      "FOOTER_LINK_URL": "{{UNSUBSCRIBE_URL}}"
    },
    "arrival": {
      "SUBJECT": "Öznur has landed in {{CITY}}",
      "PREHEADER": "Öznur’s flight home touched down at {{LANDED_TIME}}.",
      "HEADER_NOTE": "Arrived",
      "HERO_ALT": "The Earth in daylight from space, a green light over Istanbul where the flight path ends.",
      "KICKER": "The wait is over",
      "HEADLINE": "Öznur has landed in {{CITY}}.",
      "LANDED_NOTE": "{{CITY}} time, {{ARRIVE_DATE}}",
      "BODY": "Öznur is finally back home. This is the one email you asked for. Thank you for counting down with us.",
      "BUTTON_LABEL": "See the journey",
      "DEPART_LABEL": "Departed",
      "ARRIVE_LABEL": "Landed",
      "FOOTER_REASON": "You asked for this one email at {{SITE_HOST}}. There will be no others.",
      "FOOTER_LINK_LABEL": "Remove my address now",
      "FOOTER_LINK_URL": "{{UNSUBSCRIBE_URL}}"
    }
  },
  "tr": {
    "LANG": "tr",
    "CITY": "İstanbul",
    "DEPART_DATE": "30 Nis 2027",
    "ARRIVE_DATE": "1 May 2027",
    "request": {
      "SUBJECT": "Adın değerlendirmeye alındı",
      "PREHEADER": "Başka bir şey yapmana gerek yok.",
      "HEADER_NOTE": "Talep alındı",
      "HERO_ALT": "Gece Güney Amerika; yeşil noktalı temsili yolculuk rotası.",
      "KICKER": "İlgin için teşekkürler.",
      "HEADLINE": "Adın değerlendirmeye alındı.",
      "BODY": "Başka bir şey yapmana gerek yok. Bilmen gerekiyorsa öğreneceksin.",
      "FOOTER_REASON": "Bu adres {{SITE_HOST}} sitesinde girildiği için bu e-postayı aldın. Sen değilsen yok sayabilirsin.",
      "FOOTER_LINK_LABEL": "Adresimi sil",
      "FOOTER_LINK_URL": "{{UNSUBSCRIBE_URL}}"
    },
    "arrival": {
      "SUBJECT": "Öznur İstanbul’a indi",
      "PREHEADER": "Öznur’un dönüş uçuşu saat {{LANDED_TIME}} itibarıyla indi.",
      "HEADER_NOTE": "Varış",
      "HERO_ALT": "Uzaydan gündüz Dünya; İstanbul üzerinde yeşil ışık.",
      "KICKER": "Bekleyiş sona erdi",
      "HEADLINE": "Öznur İstanbul’a indi.",
      "LANDED_NOTE": "İstanbul saati, {{ARRIVE_DATE}}",
      "BODY": "Öznur sonunda evine döndü. İstediğin tek varış e-postası bu. Bizimle birlikte günleri saydığın için teşekkürler.",
      "BUTTON_LABEL": "Yolculuğu gör",
      "DEPART_LABEL": "Kalkış",
      "ARRIVE_LABEL": "Varış",
      "FOOTER_REASON": "Bu e-postayı {{SITE_HOST}} üzerinden istedin. Başka e-posta gönderilmeyecek.",
      "FOOTER_LINK_LABEL": "Adresimi sil",
      "FOOTER_LINK_URL": "{{UNSUBSCRIBE_URL}}"
    }
  },
  "es": {
    "LANG": "es",
    "CITY": "Estambul",
    "DEPART_DATE": "30 abr 2027",
    "ARRIVE_DATE": "1 may 2027",
    "request": {
      "SUBJECT": "Tu solicitud está en consideración",
      "PREHEADER": "No tienes que hacer nada más.",
      "HEADER_NOTE": "Solicitud recibida",
      "HERO_ALT": "Sudamérica de noche, con una ruta ilustrativa de puntos verdes.",
      "KICKER": "Gracias por tu interés.",
      "HEADLINE": "Tu solicitud está en consideración.",
      "BODY": "No tienes que hacer nada más. Si tienes que saberlo, lo sabrás.",
      "FOOTER_REASON": "Recibes este correo porque se introdujo esta dirección en {{SITE_HOST}}. Si no fuiste tú, ignóralo.",
      "FOOTER_LINK_LABEL": "Eliminar mi dirección",
      "FOOTER_LINK_URL": "{{UNSUBSCRIBE_URL}}"
    },
    "arrival": {
      "SUBJECT": "Öznur ha aterrizado en Estambul",
      "PREHEADER": "El vuelo de regreso de Öznur aterrizó a las {{LANDED_TIME}}.",
      "HEADER_NOTE": "Llegada",
      "HERO_ALT": "La Tierra de día desde el espacio, con una luz verde sobre Estambul.",
      "KICKER": "La espera ha terminado",
      "HEADLINE": "Öznur ha aterrizado en Estambul.",
      "LANDED_NOTE": "Hora de Estambul, {{ARRIVE_DATE}}",
      "BODY": "Öznur por fin está en casa. Este es el único aviso de llegada que pediste. Gracias por contar los días con nosotros.",
      "BUTTON_LABEL": "Ver el viaje",
      "DEPART_LABEL": "Salida",
      "ARRIVE_LABEL": "Llegada",
      "FOOTER_REASON": "Solicitaste este correo en {{SITE_HOST}}. No habrá más.",
      "FOOTER_LINK_LABEL": "Eliminar mi dirección",
      "FOOTER_LINK_URL": "{{UNSUBSCRIBE_URL}}"
    }
  }
};
const templates = {
  "request": {
    "html": "<!doctype html>\n<html lang=\"{{LANG}}\" xmlns=\"http://www.w3.org/1999/xhtml\" xmlns:v=\"urn:schemas-microsoft-com:vml\" xmlns:o=\"urn:schemas-microsoft-com:office:office\">\n<head>\n<meta charset=\"utf-8\">\n<meta name=\"viewport\" content=\"width=device-width, initial-scale=1\">\n<meta name=\"x-apple-disable-message-reformatting\">\n<meta name=\"format-detection\" content=\"telephone=no, date=no, address=no, email=no\">\n<meta name=\"color-scheme\" content=\"dark\">\n<meta name=\"supported-color-schemes\" content=\"dark\">\n<title>{{SUBJECT}}</title>\n<!--[if mso]>\n<noscript><xml><o:OfficeDocumentSettings><o:PixelsPerInch>96</o:PixelsPerInch></o:OfficeDocumentSettings></xml></noscript>\n<style>td, a, p, span { font-family: 'Segoe UI', Arial, sans-serif !important; }</style>\n<![endif]-->\n<style>\n  /* Apple Mail and a few others load the site's typeface; Gmail and Outlook ignore this and use the system font. */\n  @import url('https://fonts.googleapis.com/css2?family=Manrope:wght@300;400;500;600&display=swap');\n  :root { color-scheme: dark; supported-color-schemes: dark; }\n  body { margin: 0; padding: 0; width: 100% !important; -webkit-text-size-adjust: 100%; -ms-text-size-adjust: 100%; }\n  table { border-collapse: collapse; mso-table-lspace: 0pt; mso-table-rspace: 0pt; }\n  img { border: 0; outline: none; text-decoration: none; -ms-interpolation-mode: bicubic; }\n  a { color: #4dffa6; }\n  @media only screen and (max-width: 620px) {\n    .pad { padding-left: 24px !important; padding-right: 24px !important; }\n    .title { font-size: 28px !important; line-height: 35px !important; }\n    .figure { font-size: 72px !important; line-height: 72px !important; }\n    .code { font-size: 21px !important; line-height: 26px !important; }\n    .cta a { display: block !important; }\n    .cta { width: 100% !important; }\n  }\n</style>\n</head>\n<body style=\"margin:0;padding:0;background-color:#000103;\" bgcolor=\"#000103\">\n<div style=\"display:none;font-size:1px;line-height:1px;max-height:0;max-width:0;opacity:0;overflow:hidden;mso-hide:all;color:#000103;\">{{PREHEADER}}&nbsp;&#847;&nbsp;&#847;&nbsp;&#847;&nbsp;&#847;&nbsp;&#847;&nbsp;&#847;&nbsp;&#847;&nbsp;&#847;&nbsp;&#847;&nbsp;&#847;&nbsp;&#847;&nbsp;&#847;</div>\n<table role=\"presentation\" width=\"100%\" cellpadding=\"0\" cellspacing=\"0\" border=\"0\" bgcolor=\"#000103\" style=\"background-color:#000103;\">\n<tr><td align=\"center\" style=\"padding:0;\">\n<!--[if mso]><table role=\"presentation\" width=\"600\" cellpadding=\"0\" cellspacing=\"0\" border=\"0\" align=\"center\"><tr><td><![endif]-->\n<table role=\"presentation\" width=\"100%\" cellpadding=\"0\" cellspacing=\"0\" border=\"0\" style=\"max-width:600px;width:100%;background-color:#000103;\" bgcolor=\"#000103\">\n\n  <!-- header: the green signal light and the name -->\n  <tr><td class=\"pad\" style=\"padding:30px 40px 22px 40px;\">\n    <table role=\"presentation\" width=\"100%\" cellpadding=\"0\" cellspacing=\"0\" border=\"0\"><tr>\n      <td align=\"left\" style=\"font-family:'Manrope','Helvetica Neue',Helvetica,'Segoe UI',Arial,sans-serif;font-size:14px;line-height:20px;font-weight:500;letter-spacing:0.01em;color:#f2efe8;\"><span style=\"color:#4dffa6;font-size:11px;line-height:20px;\">&#9679;</span>&nbsp;&nbsp;{{BRAND_NAME}}</td>\n      <td align=\"right\" style=\"font-family:'Manrope','Helvetica Neue',Helvetica,'Segoe UI',Arial,sans-serif;font-size:13px;line-height:20px;font-weight:400;color:#a8a59e;\">{{HEADER_NOTE}}</td>\n    </tr></table>\n  </td></tr>\n\n  <!-- South America by night, drawn by its own city lights; the picture's edges are faded into this background -->\n  <tr><td style=\"padding:0;font-size:0;line-height:0;\">\n    <a href=\"{{SITE_URL}}\" style=\"text-decoration:none;\"><img src=\"{{ASSET_BASE_URL}}/hero-request.jpg\" width=\"600\" alt=\"{{HERO_ALT}}\" style=\"display:block;width:100%;max-width:600px;height:auto;border:0;font-family:'Manrope','Helvetica Neue',Helvetica,'Segoe UI',Arial,sans-serif;font-size:13px;line-height:18px;color:#77756f;background-color:#000103;\"></a>\n  </td></tr>\n\n  <!-- message -->\n  <tr><td class=\"pad\" style=\"padding:4px 40px 0 40px;font-family:'Manrope','Helvetica Neue',Helvetica,'Segoe UI',Arial,sans-serif;font-size:14px;line-height:20px;color:#4dffa6;\">{{KICKER}}</td></tr>\n  <tr><td class=\"pad title\" style=\"padding:10px 40px 0 40px;font-family:'Manrope','Helvetica Neue',Helvetica,'Segoe UI',Arial,sans-serif;font-size:34px;line-height:42px;font-weight:300;letter-spacing:-0.01em;color:#f2efe8;\">{{HEADLINE}}</td></tr>\n  <tr><td class=\"pad\" style=\"padding:18px 40px 0 40px;font-family:'Manrope','Helvetica Neue',Helvetica,'Segoe UI',Arial,sans-serif;font-size:16px;line-height:26px;font-weight:400;color:#a8a59e;\">{{BODY}}</td></tr>\n\n  <tr><td style=\"padding:0;font-size:0;line-height:0;\" height=\"48\">&nbsp;</td></tr>\n\n  <!-- footer -->\n  <tr><td class=\"pad\" style=\"padding:0 40px;\"><table role=\"presentation\" width=\"100%\" cellpadding=\"0\" cellspacing=\"0\" border=\"0\"><tr><td style=\"border-top:1px solid #22252b;font-size:0;line-height:0;\" height=\"1\">&nbsp;</td></tr></table></td></tr>\n  <tr><td class=\"pad\" style=\"padding:24px 40px 44px 40px;font-family:'Manrope','Helvetica Neue',Helvetica,'Segoe UI',Arial,sans-serif;font-size:12px;line-height:19px;color:#77756f;\">\n    {{FOOTER_REASON}}<br>\n    <a href=\"{{FOOTER_LINK_URL}}\" style=\"color:#a8a59e;text-decoration:underline;\">{{FOOTER_LINK_LABEL}}</a>\n    <br><br>\n    <span style=\"color:#4dffa6;font-size:9px;\">&#9679;</span>&nbsp;&nbsp;<a href=\"{{SITE_URL}}\" style=\"color:#a8a59e;text-decoration:none;\">{{BRAND_NAME}}</a>&nbsp;&nbsp;&middot;&nbsp;&nbsp;<a href=\"{{SITE_URL}}\" style=\"color:#77756f;text-decoration:none;\">{{SITE_HOST}}</a>\n  </td></tr>\n\n</table>\n<!--[if mso]></td></tr></table><![endif]-->\n</td></tr>\n</table>\n</body>\n</html>\n",
    "txt": "{{BRAND_NAME}}\n\n{{HEADLINE}}\n\n{{BODY}}\n\n--\n{{FOOTER_REASON}}\n{{FOOTER_LINK_LABEL}}: {{FOOTER_LINK_URL}}\n{{SITE_URL}}\n"
  },
  "arrival": {
    "html": "<!doctype html>\n<html lang=\"{{LANG}}\" xmlns=\"http://www.w3.org/1999/xhtml\" xmlns:v=\"urn:schemas-microsoft-com:vml\" xmlns:o=\"urn:schemas-microsoft-com:office:office\">\n<head>\n<meta charset=\"utf-8\">\n<meta name=\"viewport\" content=\"width=device-width, initial-scale=1\">\n<meta name=\"x-apple-disable-message-reformatting\">\n<meta name=\"format-detection\" content=\"telephone=no, date=no, address=no, email=no\">\n<meta name=\"color-scheme\" content=\"dark\">\n<meta name=\"supported-color-schemes\" content=\"dark\">\n<title>{{SUBJECT}}</title>\n<!--[if mso]>\n<noscript><xml><o:OfficeDocumentSettings><o:PixelsPerInch>96</o:PixelsPerInch></o:OfficeDocumentSettings></xml></noscript>\n<style>td, a, p, span { font-family: 'Segoe UI', Arial, sans-serif !important; }</style>\n<![endif]-->\n<style>\n  /* Apple Mail and a few others load the site's typeface; Gmail and Outlook ignore this and use the system font. */\n  @import url('https://fonts.googleapis.com/css2?family=Manrope:wght@300;400;500;600&display=swap');\n  :root { color-scheme: dark; supported-color-schemes: dark; }\n  body { margin: 0; padding: 0; width: 100% !important; -webkit-text-size-adjust: 100%; -ms-text-size-adjust: 100%; }\n  table { border-collapse: collapse; mso-table-lspace: 0pt; mso-table-rspace: 0pt; }\n  img { border: 0; outline: none; text-decoration: none; -ms-interpolation-mode: bicubic; }\n  a { color: #4dffa6; }\n  @media only screen and (max-width: 620px) {\n    .pad { padding-left: 24px !important; padding-right: 24px !important; }\n    .title { font-size: 28px !important; line-height: 35px !important; }\n    .figure { font-size: 72px !important; line-height: 72px !important; }\n    .code { font-size: 21px !important; line-height: 26px !important; }\n    .cta a { display: block !important; }\n    .cta { width: 100% !important; }\n  }\n</style>\n</head>\n<body style=\"margin:0;padding:0;background-color:#000103;\" bgcolor=\"#000103\">\n<div style=\"display:none;font-size:1px;line-height:1px;max-height:0;max-width:0;opacity:0;overflow:hidden;mso-hide:all;color:#000103;\">{{PREHEADER}}&nbsp;&#847;&nbsp;&#847;&nbsp;&#847;&nbsp;&#847;&nbsp;&#847;&nbsp;&#847;&nbsp;&#847;&nbsp;&#847;&nbsp;&#847;&nbsp;&#847;&nbsp;&#847;&nbsp;&#847;</div>\n<table role=\"presentation\" width=\"100%\" cellpadding=\"0\" cellspacing=\"0\" border=\"0\" bgcolor=\"#000103\" style=\"background-color:#000103;\">\n<tr><td align=\"center\" style=\"padding:0;\">\n<!--[if mso]><table role=\"presentation\" width=\"600\" cellpadding=\"0\" cellspacing=\"0\" border=\"0\" align=\"center\"><tr><td><![endif]-->\n<table role=\"presentation\" width=\"100%\" cellpadding=\"0\" cellspacing=\"0\" border=\"0\" style=\"max-width:600px;width:100%;background-color:#000103;\" bgcolor=\"#000103\">\n\n  <!-- header: the green signal light and the name -->\n  <tr><td class=\"pad\" style=\"padding:30px 40px 22px 40px;\">\n    <table role=\"presentation\" width=\"100%\" cellpadding=\"0\" cellspacing=\"0\" border=\"0\"><tr>\n      <td align=\"left\" style=\"font-family:'Manrope','Helvetica Neue',Helvetica,'Segoe UI',Arial,sans-serif;font-size:14px;line-height:20px;font-weight:500;letter-spacing:0.01em;color:#f2efe8;\"><span style=\"color:#4dffa6;font-size:11px;line-height:20px;\">&#9679;</span>&nbsp;&nbsp;{{BRAND_NAME}}</td>\n      <td align=\"right\" style=\"font-family:'Manrope','Helvetica Neue',Helvetica,'Segoe UI',Arial,sans-serif;font-size:13px;line-height:20px;font-weight:400;color:#a8a59e;\">{{HEADER_NOTE}}</td>\n    </tr></table>\n  </td></tr>\n\n  <!-- the Earth, rendered by the website itself; its edges are faded into this background -->\n  <tr><td style=\"padding:0;font-size:0;line-height:0;\">\n    <a href=\"{{SITE_URL}}\" style=\"text-decoration:none;\"><img src=\"{{ASSET_BASE_URL}}/hero-arrival.jpg\" width=\"600\" alt=\"{{HERO_ALT}}\" style=\"display:block;width:100%;max-width:600px;height:auto;border:0;font-family:'Manrope','Helvetica Neue',Helvetica,'Segoe UI',Arial,sans-serif;font-size:13px;line-height:18px;color:#77756f;background-color:#000103;\"></a>\n  </td></tr>\n\n  <!-- message -->\n  <tr><td class=\"pad\" style=\"padding:4px 40px 0 40px;font-family:'Manrope','Helvetica Neue',Helvetica,'Segoe UI',Arial,sans-serif;font-size:14px;line-height:20px;color:#4dffa6;\">{{KICKER}}</td></tr>\n  <tr><td class=\"pad title\" style=\"padding:10px 40px 0 40px;font-family:'Manrope','Helvetica Neue',Helvetica,'Segoe UI',Arial,sans-serif;font-size:34px;line-height:42px;font-weight:300;letter-spacing:-0.01em;color:#f2efe8;\">{{HEADLINE}}</td></tr>\n\n  <!-- the moment: the landing time, set the way the website sets its countdown -->\n  <tr><td class=\"pad\" style=\"padding:26px 40px 0 40px;font-family:'Manrope','Helvetica Neue',Helvetica,'Segoe UI',Arial,sans-serif;\">\n    <span class=\"figure\" style=\"font-family:'Manrope','Helvetica Neue',Helvetica,'Segoe UI',Arial,sans-serif;font-size:92px;line-height:92px;font-weight:300;letter-spacing:-0.03em;color:#f2efe8;\">{{LANDED_TIME}}</span>\n  </td></tr>\n  <tr><td class=\"pad\" style=\"padding:6px 40px 0 40px;font-family:'Manrope','Helvetica Neue',Helvetica,'Segoe UI',Arial,sans-serif;font-size:14px;line-height:20px;color:#a8a59e;\">{{LANDED_NOTE}}</td></tr>\n  <tr><td class=\"pad\" style=\"padding:22px 40px 0 40px;font-family:'Manrope','Helvetica Neue',Helvetica,'Segoe UI',Arial,sans-serif;font-size:16px;line-height:26px;font-weight:400;color:#a8a59e;\">{{BODY}}</td></tr>\n\n  <tr><td class=\"pad\" style=\"padding:38px 40px 0 40px;\"><table role=\"presentation\" width=\"100%\" cellpadding=\"0\" cellspacing=\"0\" border=\"0\"><tr><td style=\"border-top:1px solid #22252b;font-size:0;line-height:0;\" height=\"1\">&nbsp;</td></tr></table></td></tr>\n  <tr><td style=\"padding:0;font-size:0;line-height:0;\" height=\"30\">&nbsp;</td></tr>\n\n  <!-- the flight, as on the website: where it leaves from, where it lands -->\n  <tr><td class=\"pad\" style=\"padding:0 40px 34px 40px;\">\n    <table role=\"presentation\" width=\"100%\" cellpadding=\"0\" cellspacing=\"0\" border=\"0\"><tr>\n      <td align=\"left\" valign=\"top\" width=\"34%\" style=\"font-family:'Manrope','Helvetica Neue',Helvetica,'Segoe UI',Arial,sans-serif;\">\n        <div style=\"font-family:'Manrope','Helvetica Neue',Helvetica,'Segoe UI',Arial,sans-serif;font-size:12px;line-height:18px;color:#77756f;\">{{DEPART_LABEL}}</div>\n        <div class=\"code\" style=\"font-family:'Manrope','Helvetica Neue',Helvetica,'Segoe UI',Arial,sans-serif;font-size:24px;line-height:30px;font-weight:500;color:#f2efe8;letter-spacing:0.01em;\">{{DEPART_CODE}}&nbsp;{{DEPART_TIME}}</div>\n        <div style=\"font-family:'Manrope','Helvetica Neue',Helvetica,'Segoe UI',Arial,sans-serif;font-size:13px;line-height:19px;color:#a8a59e;\">{{DEPART_DATE}}</div>\n      </td>\n      <td valign=\"top\" style=\"padding:33px 12px 0 12px;\">\n        <table role=\"presentation\" width=\"100%\" cellpadding=\"0\" cellspacing=\"0\" border=\"0\"><tr><td style=\"border-top:1px solid #4dffa6;font-size:0;line-height:0;\" height=\"1\">&nbsp;</td></tr></table>\n      </td>\n      <td align=\"right\" valign=\"top\" width=\"34%\" style=\"font-family:'Manrope','Helvetica Neue',Helvetica,'Segoe UI',Arial,sans-serif;\">\n        <div style=\"font-family:'Manrope','Helvetica Neue',Helvetica,'Segoe UI',Arial,sans-serif;font-size:12px;line-height:18px;color:#4dffa6;\">&#10003;&nbsp;{{ARRIVE_LABEL}}</div>\n        <div class=\"code\" style=\"font-family:'Manrope','Helvetica Neue',Helvetica,'Segoe UI',Arial,sans-serif;font-size:24px;line-height:30px;font-weight:500;color:#4dffa6;letter-spacing:0.01em;\">{{ARRIVE_CODE}}&nbsp;{{ARRIVE_TIME}}</div>\n        <div style=\"font-family:'Manrope','Helvetica Neue',Helvetica,'Segoe UI',Arial,sans-serif;font-size:13px;line-height:19px;color:#a8a59e;\">{{ARRIVE_DATE}}</div>\n      </td>\n    </tr></table>\n  </td></tr>\n\n  <!-- an optional way back to the page -->\n  <tr><td class=\"pad\" style=\"padding:0 40px 44px 40px;\">\n    <table role=\"presentation\" class=\"cta\" cellpadding=\"0\" cellspacing=\"0\" border=\"0\" style=\"border-collapse:separate;\"><tr>\n      <td align=\"center\" style=\"border:1px solid #4dffa6;border-radius:999px;padding:0;\">\n        <a href=\"{{SITE_URL}}\" style=\"display:inline-block;padding:14px 30px;font-family:'Manrope','Helvetica Neue',Helvetica,'Segoe UI',Arial,sans-serif;font-size:15px;line-height:20px;font-weight:500;color:#4dffa6;text-decoration:none;border-radius:999px;\">{{BUTTON_LABEL}}</a>\n      </td>\n    </tr></table>\n  </td></tr>\n\n  <!-- footer -->\n  <tr><td class=\"pad\" style=\"padding:0 40px;\"><table role=\"presentation\" width=\"100%\" cellpadding=\"0\" cellspacing=\"0\" border=\"0\"><tr><td style=\"border-top:1px solid #22252b;font-size:0;line-height:0;\" height=\"1\">&nbsp;</td></tr></table></td></tr>\n  <tr><td class=\"pad\" style=\"padding:24px 40px 44px 40px;font-family:'Manrope','Helvetica Neue',Helvetica,'Segoe UI',Arial,sans-serif;font-size:12px;line-height:19px;color:#77756f;\">\n    {{FOOTER_REASON}}<br>\n    <a href=\"{{FOOTER_LINK_URL}}\" style=\"color:#a8a59e;text-decoration:underline;\">{{FOOTER_LINK_LABEL}}</a>\n    <br><br>\n    <span style=\"color:#4dffa6;font-size:9px;\">&#9679;</span>&nbsp;&nbsp;<a href=\"{{SITE_URL}}\" style=\"color:#a8a59e;text-decoration:none;\">{{BRAND_NAME}}</a>&nbsp;&nbsp;&middot;&nbsp;&nbsp;<a href=\"{{SITE_URL}}\" style=\"color:#77756f;text-decoration:none;\">{{SITE_HOST}}</a>\n  </td></tr>\n\n</table>\n<!--[if mso]></td></tr></table><![endif]-->\n</td></tr>\n</table>\n</body>\n</html>\n",
    "txt": "{{BRAND_NAME}}\n\n{{HEADLINE}}\n{{LANDED_TIME}} ({{LANDED_NOTE}})\n\n{{BODY}}\n\n{{DEPART_LABEL}}: {{DEPART_CODE}} {{DEPART_TIME}}, {{DEPART_DATE}}\n{{ARRIVE_LABEL}}: {{ARRIVE_CODE}} {{ARRIVE_TIME}}, {{ARRIVE_DATE}}\n\n{{BUTTON_LABEL}}: {{SITE_URL}}\n\n--\n{{FOOTER_REASON}}\n{{FOOTER_LINK_LABEL}}: {{FOOTER_LINK_URL}}\n"
  }
};
const homecoming = site.milestones.find(m => m.primary);
const [departCode, arriveCode, homeId, plannedArrival] = homecoming.flight;
const departZone = site.locations.find(p => p.id === homecoming.location).timeZone;
const arriveZone = site.locations.find(p => p.id === homeId).timeZone;
const locales = { en: 'en-GB', tr: 'tr-TR', es: 'es-ES' };
const asTime = (value, zone) => new Intl.DateTimeFormat('en-GB', {timeZone: zone, hour:'2-digit', minute:'2-digit', hourCycle:'h23'}).format(new Date(value));
const asDate = (value, zone, lang) => new Intl.DateTimeFormat(locales[lang], {timeZone: zone, day:'numeric', month:'short', year:'numeric'}).format(new Date(value));
const esc = value => String(value).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c]);
function expand(template, values, html = false) {
  const resolve = (str, depth=0) => {
    if(depth > 5) throw Error('Nested email placeholder');
    return String(str).replace(/\{\{(\w+)\}\}/g, (_, name) => {
      if (!(name in values)) throw Error('Missing email field: ' + name);
      return resolve(values[name],depth+1);
    });
  };
  return template.replace(/\{\{(\w+)\}\}/g, (whole) => html ? esc(resolve(whole)) : resolve(whole));
}
function mail(lang, kind, { siteUrl, unsubscribeUrl, arrivalAt = plannedArrival }) {
  const {request, arrival, ...locale} = copy[lang];
  const values = {...copy.shared, ...locale, ...(kind === 'request' ? request : arrival),
    SITE_URL: siteUrl, SITE_HOST: new URL(siteUrl).host, ASSET_BASE_URL: siteUrl + '/email',
    UNSUBSCRIBE_URL: unsubscribeUrl,
    DEPART_CODE: departCode, ARRIVE_CODE: arriveCode,
    DEPART_TIME: asTime(homecoming.date, departZone), DEPART_DATE: asDate(homecoming.date, departZone,lang),
    ARRIVE_TIME: asTime(arrivalAt, arriveZone), ARRIVE_DATE: asDate(arrivalAt,arriveZone,lang),
    LANDED_TIME: asTime(arrivalAt, arriveZone)
  };
  return {subject:expand('{{SUBJECT}}',values),html:expand(templates[kind].html,values,true),text:expand(templates[kind].txt,values)};
}
export const confirmation = Object.fromEntries(Object.keys(locales).map(lang => [lang, options => mail(lang,'request',options)]));
export const arrival = Object.fromEntries(Object.keys(locales).map(lang => [lang, options => mail(lang,'arrival',options)]));
