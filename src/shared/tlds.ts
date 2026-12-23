import type { TldCategoryId, TldCategoryMeta, TldEntry } from './types.ts';

export const TLD_CATEGORIES: TldCategoryMeta[] = [
  {
    id: 'generic',
    name: 'Generiche (gTLD)',
    shortName: 'Generiche',
    description: 'Estensioni internazionali storiche e universali (.com, .net, .org, .info, .biz, .pro).',
  },
  {
    id: 'europe',
    name: 'Europa',
    shortName: 'Europa',
    description: 'Estensioni nazionali europee ed area UE/EEA (.it, .eu, .de, .fr, .es, .uk, .ch, .nl e 50+ altre).',
  },
  {
    id: 'americas',
    name: 'Americhe',
    shortName: 'Americhe',
    description: 'Nord, Centro e Sud America e Caraibi (.us, .ca, .mx, .br, .ar, .cl, .co, .ai e 35+ altre).',
  },
  {
    id: 'asia',
    name: 'Asia & Medio Oriente',
    shortName: 'Asia',
    description: 'Mercati asiatici e mediorientali (.jp, .cn, .hk, .tw, .kr, .sg, .in, .ae, .il, .sa e 35+ altre).',
  },
  {
    id: 'oceania',
    name: 'Oceania & Pacifico',
    shortName: 'Oceania',
    description: 'Australia, Nuova Zelanda e isole del Pacifico (.au, .com.au, .nz, .tv, .ws, .to, .fm, .cc).',
  },
  {
    id: 'africa',
    name: 'Africa',
    shortName: 'Africa',
    description: 'Estensioni nazionali del continente africano (.za, .co.za, .eg, .ma, .ng, .ke, .tn e 45+ altre).',
  },
  {
    id: 'new_gtld',
    name: 'New gTLD',
    shortName: 'New gTLD',
    description: 'Nuove estensioni tematiche, tech, retail, corporate e geo-brand (.app, .dev, .shop, .cloud, .srl, .luxury e 200+ altre).',
  },
];

export const TLD_CATALOG: TldEntry[] = [
  // ======================== GENERICHE ========================
  { tld: 'com', category: 'generic', label: 'Commerciale globale', popular: true },
  { tld: 'net', category: 'generic', label: 'Rete e servizi', popular: true },
  { tld: 'org', category: 'generic', label: 'Organizzazioni', popular: true },
  { tld: 'info', category: 'generic', label: 'Informazione', popular: true },
  { tld: 'biz', category: 'generic', label: 'Business', popular: true },
  { tld: 'pro', category: 'generic', label: 'Professionisti', popular: true },
  { tld: 'name', category: 'generic', label: 'Persone e nomi' },
  { tld: 'mobi', category: 'generic', label: 'Mobile' },
  { tld: 'tel', category: 'generic', label: 'Contatti e telecom' },
  { tld: 'asia', category: 'generic', label: 'Sponsorizzato Asia-Pacifico' },
  { tld: 'jobs', category: 'generic', label: 'Risorse umane e lavoro' },
  { tld: 'travel', category: 'generic', label: 'Turismo e viaggi' },
  { tld: 'cat', category: 'generic', label: 'Comunità catalana' },
  { tld: 'aero', category: 'generic', label: 'Aviazione' },
  { tld: 'coop', category: 'generic', label: 'Cooperative' },
  { tld: 'museum', category: 'generic', label: 'Musei' },
  { tld: 'xxx', category: 'generic', label: 'Adult / Protezione difensiva' },

  // ======================== EUROPA ========================
  { tld: 'it', category: 'europe', label: 'Italia', popular: true },
  { tld: 'eu', category: 'europe', label: 'Unione Europea', popular: true },
  { tld: 'de', category: 'europe', label: 'Germania', popular: true },
  { tld: 'fr', category: 'europe', label: 'Francia', popular: true },
  { tld: 'es', category: 'europe', label: 'Spagna', popular: true },
  { tld: 'uk', category: 'europe', label: 'Regno Unito', popular: true },
  { tld: 'co.uk', category: 'europe', label: 'Regno Unito (Commerciale)', popular: true },
  { tld: 'org.uk', category: 'europe', label: 'Regno Unito (Org)' },
  { tld: 'ch', category: 'europe', label: 'Svizzera', popular: true },
  { tld: 'at', category: 'europe', label: 'Austria', popular: true },
  { tld: 'nl', category: 'europe', label: 'Paesi Bassi', popular: true },
  { tld: 'be', category: 'europe', label: 'Belgio', popular: true },
  { tld: 'pt', category: 'europe', label: 'Portogallo', popular: true },
  { tld: 'pl', category: 'europe', label: 'Polonia', popular: true },
  { tld: 'se', category: 'europe', label: 'Svezia', popular: true },
  { tld: 'no', category: 'europe', label: 'Norvegia', popular: true },
  { tld: 'dk', category: 'europe', label: 'Danimarca', popular: true },
  { tld: 'fi', category: 'europe', label: 'Finlandia', popular: true },
  { tld: 'ie', category: 'europe', label: 'Irlanda', popular: true },
  { tld: 'gr', category: 'europe', label: 'Grecia', popular: true },
  { tld: 'cz', category: 'europe', label: 'Repubblica Ceca', popular: true },
  { tld: 'sk', category: 'europe', label: 'Slovacchia' },
  { tld: 'hu', category: 'europe', label: 'Ungheria' },
  { tld: 'ro', category: 'europe', label: 'Romania' },
  { tld: 'bg', category: 'europe', label: 'Bulgaria' },
  { tld: 'hr', category: 'europe', label: 'Croazia' },
  { tld: 'si', category: 'europe', label: 'Slovenia' },
  { tld: 'lt', category: 'europe', label: 'Lituania' },
  { tld: 'lv', category: 'europe', label: 'Lettonia' },
  { tld: 'ee', category: 'europe', label: 'Estonia' },
  { tld: 'lu', category: 'europe', label: 'Lussemburgo' },
  { tld: 'mt', category: 'europe', label: 'Malta' },
  { tld: 'cy', category: 'europe', label: 'Cipro' },
  { tld: 'is', category: 'europe', label: 'Islanda' },
  { tld: 'li', category: 'europe', label: 'Liechtenstein' },
  { tld: 'mc', category: 'europe', label: 'Principato di Monaco' },
  { tld: 'sm', category: 'europe', label: 'San Marino' },
  { tld: 'ad', category: 'europe', label: 'Andorra' },
  { tld: 'ua', category: 'europe', label: 'Ucraina' },
  { tld: 'rs', category: 'europe', label: 'Serbia' },
  { tld: 'ba', category: 'europe', label: 'Bosnia ed Erzegovina' },
  { tld: 'al', category: 'europe', label: 'Albania' },
  { tld: 'mk', category: 'europe', label: 'Macedonia del Nord' },
  { tld: 'me', category: 'europe', label: 'Montenegro', popular: true },
  { tld: 'md', category: 'europe', label: 'Moldavia' },
  { tld: 'by', category: 'europe', label: 'Bielorussia' },
  { tld: 'ru', category: 'europe', label: 'Russia' },
  { tld: 'tr', category: 'europe', label: 'Turchia' },
  { tld: 'ge', category: 'europe', label: 'Georgia' },
  { tld: 'am', category: 'europe', label: 'Armenia' },
  { tld: 'az', category: 'europe', label: 'Azerbaigian' },
  { tld: 'fo', category: 'europe', label: 'Isole Faroe' },
  { tld: 'gg', category: 'europe', label: 'Guernsey' },
  { tld: 'je', category: 'europe', label: 'Jersey' },
  { tld: 'im', category: 'europe', label: 'Isola di Man' },
  { tld: 'gi', category: 'europe', label: 'Gibilterra' },

  // ======================== AMERICHE ========================
  { tld: 'us', category: 'americas', label: 'Stati Uniti', popular: true },
  { tld: 'ca', category: 'americas', label: 'Canada', popular: true },
  { tld: 'mx', category: 'americas', label: 'Messico', popular: true },
  { tld: 'br', category: 'americas', label: 'Brasile', popular: true },
  { tld: 'com.br', category: 'americas', label: 'Brasile (Commerciale)', popular: true },
  { tld: 'ar', category: 'americas', label: 'Argentina', popular: true },
  { tld: 'com.ar', category: 'americas', label: 'Argentina (Commerciale)' },
  { tld: 'cl', category: 'americas', label: 'Cile', popular: true },
  { tld: 'co', category: 'americas', label: 'Colombia / Globale', popular: true },
  { tld: 'ai', category: 'americas', label: 'Anguilla / Intelligenza Artificiale', popular: true },
  { tld: 'pe', category: 'americas', label: 'Perù' },
  { tld: 'ec', category: 'americas', label: 'Ecuador' },
  { tld: 'uy', category: 'americas', label: 'Uruguay' },
  { tld: 'py', category: 'americas', label: 'Paraguay' },
  { tld: 'bo', category: 'americas', label: 'Bolivia' },
  { tld: 've', category: 'americas', label: 'Venezuela' },
  { tld: 'cr', category: 'americas', label: 'Costa Rica' },
  { tld: 'pa', category: 'americas', label: 'Panama' },
  { tld: 'gt', category: 'americas', label: 'Guatemala' },
  { tld: 'hn', category: 'americas', label: 'Honduras' },
  { tld: 'sv', category: 'americas', label: 'El Salvador' },
  { tld: 'ni', category: 'americas', label: 'Nicaragua' },
  { tld: 'do', category: 'americas', label: 'Repubblica Dominicana' },
  { tld: 'pr', category: 'americas', label: 'Porto Rico' },
  { tld: 'jm', category: 'americas', label: 'Giamaica' },
  { tld: 'tt', category: 'americas', label: 'Trinidad e Tobago' },
  { tld: 'bs', category: 'americas', label: 'Bahamas' },
  { tld: 'bb', category: 'americas', label: 'Barbados' },
  { tld: 'bz', category: 'americas', label: 'Belize' },
  { tld: 'gy', category: 'americas', label: 'Guyana' },
  { tld: 'sr', category: 'americas', label: 'Suriname' },
  { tld: 'ht', category: 'americas', label: 'Haiti' },
  { tld: 'ag', category: 'americas', label: 'Antigua e Barbuda' },
  { tld: 'bm', category: 'americas', label: 'Bermuda' },
  { tld: 'ky', category: 'americas', label: 'Isole Cayman' },
  { tld: 'vg', category: 'americas', label: 'Isole Vergini Britanniche' },
  { tld: 'vc', category: 'americas', label: 'Saint Vincent e Grenadine' },
  { tld: 'lc', category: 'americas', label: 'Santa Lucia' },
  { tld: 'gd', category: 'americas', label: 'Grenada' },
  { tld: 'kn', category: 'americas', label: 'Saint Kitts e Nevis' },
  { tld: 'dm', category: 'americas', label: 'Dominica' },
  { tld: 'ms', category: 'americas', label: 'Montserrat' },
  { tld: 'tc', category: 'americas', label: 'Turks e Caicos' },
  { tld: 'aw', category: 'americas', label: 'Aruba' },
  { tld: 'cw', category: 'americas', label: 'Curaçao' },
  { tld: 'sx', category: 'americas', label: 'Sint Maarten' },
  { tld: 'gl', category: 'americas', label: 'Groenlandia' },

  // ======================== ASIA & MEDIO ORIENTE ========================
  { tld: 'jp', category: 'asia', label: 'Giappone', popular: true },
  { tld: 'co.jp', category: 'asia', label: 'Giappone (Commerciale)', popular: true },
  { tld: 'cn', category: 'asia', label: 'Cina', popular: true },
  { tld: 'com.cn', category: 'asia', label: 'Cina (Commerciale)' },
  { tld: 'hk', category: 'asia', label: 'Hong Kong', popular: true },
  { tld: 'tw', category: 'asia', label: 'Taiwan', popular: true },
  { tld: 'kr', category: 'asia', label: 'Corea del Sud', popular: true },
  { tld: 'co.kr', category: 'asia', label: 'Corea del Sud (Commerciale)' },
  { tld: 'sg', category: 'asia', label: 'Singapore', popular: true },
  { tld: 'in', category: 'asia', label: 'India', popular: true },
  { tld: 'co.in', category: 'asia', label: 'India (Commerciale)' },
  { tld: 'ae', category: 'asia', label: 'Emirati Arabi Uniti', popular: true },
  { tld: 'sa', category: 'asia', label: 'Arabia Saudita', popular: true },
  { tld: 'il', category: 'asia', label: 'Israele', popular: true },
  { tld: 'co.il', category: 'asia', label: 'Israele (Commerciale)' },
  { tld: 'id', category: 'asia', label: 'Indonesia' },
  { tld: 'my', category: 'asia', label: 'Malesia' },
  { tld: 'th', category: 'asia', label: 'Thailandia' },
  { tld: 'vn', category: 'asia', label: 'Vietnam' },
  { tld: 'ph', category: 'asia', label: 'Filippine' },
  { tld: 'pk', category: 'asia', label: 'Pakistan' },
  { tld: 'bd', category: 'asia', label: 'Bangladesh' },
  { tld: 'lk', category: 'asia', label: 'Sri Lanka' },
  { tld: 'np', category: 'asia', label: 'Nepal' },
  { tld: 'kh', category: 'asia', label: 'Cambogia' },
  { tld: 'la', category: 'asia', label: 'Laos' },
  { tld: 'mm', category: 'asia', label: 'Myanmar' },
  { tld: 'mn', category: 'asia', label: 'Mongolia' },
  { tld: 'kz', category: 'asia', label: 'Kazakistan' },
  { tld: 'uz', category: 'asia', label: 'Uzbekistan' },
  { tld: 'kg', category: 'asia', label: 'Kirghizistan' },
  { tld: 'tj', category: 'asia', label: 'Tagikistan' },
  { tld: 'tm', category: 'asia', label: 'Turkmenistan' },
  { tld: 'qa', category: 'asia', label: 'Qatar' },
  { tld: 'kw', category: 'asia', label: 'Kuwait' },
  { tld: 'bh', category: 'asia', label: 'Bahrein' },
  { tld: 'om', category: 'asia', label: 'Oman' },
  { tld: 'jo', category: 'asia', label: 'Giordania' },
  { tld: 'lb', category: 'asia', label: 'Libano' },
  { tld: 'iq', category: 'asia', label: 'Iraq' },
  { tld: 'ir', category: 'asia', label: 'Iran' },
  { tld: 'ps', category: 'asia', label: 'Palestina' },
  { tld: 'bn', category: 'asia', label: 'Brunei' },
  { tld: 'bt', category: 'asia', label: 'Bhutan' },
  { tld: 'mv', category: 'asia', label: 'Maldive' },
  { tld: 'tl', category: 'asia', label: 'Timor Est' },
  { tld: 'mo', category: 'asia', label: 'Macao' },
  { tld: 'io', category: 'asia', label: 'Territorio Brit. Oceano Indiano / Tech', popular: true },

  // ======================== OCEANIA ========================
  { tld: 'au', category: 'oceania', label: 'Australia', popular: true },
  { tld: 'com.au', category: 'oceania', label: 'Australia (Commerciale)', popular: true },
  { tld: 'nz', category: 'oceania', label: 'Nuova Zelanda', popular: true },
  { tld: 'co.nz', category: 'oceania', label: 'Nuova Zelanda (Commerciale)' },
  { tld: 'tv', category: 'oceania', label: 'Tuvalu / Media & Video', popular: true },
  { tld: 'fm', category: 'oceania', label: 'Micronesia / Audio & Radio', popular: true },
  { tld: 'ws', category: 'oceania', label: 'Samoa' },
  { tld: 'to', category: 'oceania', label: 'Tonga' },
  { tld: 'cc', category: 'oceania', label: 'Isole Cocos', popular: true },
  { tld: 'cx', category: 'oceania', label: 'Isola di Natale' },
  { tld: 'fj', category: 'oceania', label: 'Figi' },
  { tld: 'pg', category: 'oceania', label: 'Papua Nuova Guinea' },
  { tld: 'sb', category: 'oceania', label: 'Isole Salomone' },
  { tld: 'vu', category: 'oceania', label: 'Vanuatu' },
  { tld: 'nc', category: 'oceania', label: 'Nuova Caledonia' },
  { tld: 'pf', category: 'oceania', label: 'Polinesia Francese' },
  { tld: 'pw', category: 'oceania', label: 'Palau' },
  { tld: 'ki', category: 'oceania', label: 'Kiribati' },
  { tld: 'nr', category: 'oceania', label: 'Nauru' },
  { tld: 'nu', category: 'oceania', label: 'Niue' },
  { tld: 'ck', category: 'oceania', label: 'Isole Cook' },
  { tld: 'tk', category: 'oceania', label: 'Tokelau' },
  { tld: 'as', category: 'oceania', label: 'Samoa Americane' },
  { tld: 'nf', category: 'oceania', label: 'Isola Norfolk' },

  // ======================== AFRICA ========================
  { tld: 'za', category: 'africa', label: 'Sudafrica', popular: true },
  { tld: 'co.za', category: 'africa', label: 'Sudafrica (Commerciale)', popular: true },
  { tld: 'ma', category: 'africa', label: 'Marocco', popular: true },
  { tld: 'eg', category: 'africa', label: 'Egitto', popular: true },
  { tld: 'ng', category: 'africa', label: 'Nigeria', popular: true },
  { tld: 'com.ng', category: 'africa', label: 'Nigeria (Commerciale)' },
  { tld: 'ke', category: 'africa', label: 'Kenya', popular: true },
  { tld: 'co.ke', category: 'africa', label: 'Kenya (Commerciale)' },
  { tld: 'tn', category: 'africa', label: 'Tunisia', popular: true },
  { tld: 'dz', category: 'africa', label: 'Algeria' },
  { tld: 'ly', category: 'africa', label: 'Libia' },
  { tld: 'gh', category: 'africa', label: 'Ghana' },
  { tld: 'tz', category: 'africa', label: 'Tanzania' },
  { tld: 'ug', category: 'africa', label: 'Uganda' },
  { tld: 'rw', category: 'africa', label: 'Ruanda' },
  { tld: 'et', category: 'africa', label: 'Etiopia' },
  { tld: 'sn', category: 'africa', label: 'Senegal' },
  { tld: 'ci', category: 'africa', label: 'Costa d’Avorio' },
  { tld: 'cm', category: 'africa', label: 'Camerun' },
  { tld: 'ao', category: 'africa', label: 'Angola' },
  { tld: 'mz', category: 'africa', label: 'Mozambico' },
  { tld: 'zm', category: 'africa', label: 'Zambia' },
  { tld: 'zw', category: 'africa', label: 'Zimbabwe' },
  { tld: 'bw', category: 'africa', label: 'Botswana' },
  { tld: 'na', category: 'africa', label: 'Namibia' },
  { tld: 'mu', category: 'africa', label: 'Mauritius' },
  { tld: 'sc', category: 'africa', label: 'Seychelles' },
  { tld: 'mg', category: 'africa', label: 'Madagascar' },
  { tld: 're', category: 'africa', label: 'Riunione' },
  { tld: 'bj', category: 'africa', label: 'Benin' },
  { tld: 'bf', category: 'africa', label: 'Burkina Faso' },
  { tld: 'ml', category: 'africa', label: 'Mali' },
  { tld: 'ne', category: 'africa', label: 'Niger' },
  { tld: 'tg', category: 'africa', label: 'Togo' },
  { tld: 'ga', category: 'africa', label: 'Gabon' },
  { tld: 'cg', category: 'africa', label: 'Repubblica del Congo' },
  { tld: 'cd', category: 'africa', label: 'RD del Congo' },
  { tld: 'sd', category: 'africa', label: 'Sudan' },
  { tld: 'so', category: 'africa', label: 'Somalia' },
  { tld: 'dj', category: 'africa', label: 'Gibuti' },
  { tld: 'gm', category: 'africa', label: 'Gambia' },
  { tld: 'gn', category: 'africa', label: 'Guinea' },
  { tld: 'cv', category: 'africa', label: 'Capo Verde' },
  { tld: 'st', category: 'africa', label: 'São Tomé e Príncipe' },
  { tld: 'ls', category: 'africa', label: 'Lesotho' },
  { tld: 'mw', category: 'africa', label: 'Malawi' },
  { tld: 'bi', category: 'africa', label: 'Burundi' },
  { tld: 'mr', category: 'africa', label: 'Mauritania' },
  { tld: 'sh', category: 'africa', label: 'Sant’Elena' },
  { tld: 'sl', category: 'africa', label: 'Sierra Leone' },
  { tld: 'lr', category: 'africa', label: 'Liberia' },

  // ======================== NEW gTLD ========================
  // Tech, Cloud & Digital
  { tld: 'app', category: 'new_gtld', label: 'Tech · Applicazioni', popular: true },
  { tld: 'dev', category: 'new_gtld', label: 'Tech · Sviluppo', popular: true },
  { tld: 'tech', category: 'new_gtld', label: 'Tech · Tecnologia', popular: true },
  { tld: 'cloud', category: 'new_gtld', label: 'Tech · Cloud', popular: true },
  { tld: 'digital', category: 'new_gtld', label: 'Tech · Digitale', popular: true },
  { tld: 'online', category: 'new_gtld', label: 'Web · Online', popular: true },
  { tld: 'site', category: 'new_gtld', label: 'Web · Sito', popular: true },
  { tld: 'xyz', category: 'new_gtld', label: 'Generico · New gTLD', popular: true },
  { tld: 'software', category: 'new_gtld', label: 'Tech · Software' },
  { tld: 'systems', category: 'new_gtld', label: 'Tech · Sistemi' },
  { tld: 'network', category: 'new_gtld', label: 'Tech · Reti' },
  { tld: 'host', category: 'new_gtld', label: 'Tech · Hosting' },
  { tld: 'hosting', category: 'new_gtld', label: 'Tech · Hosting' },
  { tld: 'domains', category: 'new_gtld', label: 'Tech · Domini' },
  { tld: 'email', category: 'new_gtld', label: 'Tech · Email' },
  { tld: 'data', category: 'new_gtld', label: 'Tech · Dati' },
  { tld: 'code', category: 'new_gtld', label: 'Tech · Codice' },
  { tld: 'bot', category: 'new_gtld', label: 'Tech · AI & Bot' },
  { tld: 'page', category: 'new_gtld', label: 'Web · Pagina' },
  { tld: 'link', category: 'new_gtld', label: 'Web · Link' },
  { tld: 'click', category: 'new_gtld', label: 'Web · Click' },
  { tld: 'security', category: 'new_gtld', label: 'Tech · Sicurezza' },
  { tld: 'protection', category: 'new_gtld', label: 'Tech · Protezione' },
  { tld: 'space', category: 'new_gtld', label: 'Tech · Spazio' },
  { tld: 'science', category: 'new_gtld', label: 'Ricerca · Scienza' },
  { tld: 'research', category: 'new_gtld', label: 'Ricerca' },

  // E-commerce, Retail & Lifestyle
  { tld: 'store', category: 'new_gtld', label: 'Retail · Store', popular: true },
  { tld: 'shop', category: 'new_gtld', label: 'Retail · Shop', popular: true },
  { tld: 'shopping', category: 'new_gtld', label: 'Retail · Shopping' },
  { tld: 'market', category: 'new_gtld', label: 'Retail · Mercato' },
  { tld: 'boutique', category: 'new_gtld', label: 'Retail · Boutique' },
  { tld: 'deals', category: 'new_gtld', label: 'Retail · Offerte' },
  { tld: 'sale', category: 'new_gtld', label: 'Retail · Vendite' },
  { tld: 'trade', category: 'new_gtld', label: 'Commercio · Trade' },
  { tld: 'direct', category: 'new_gtld', label: 'Commercio · Diretto' },
  { tld: 'express', category: 'new_gtld', label: 'Commercio · Express' },
  { tld: 'promo', category: 'new_gtld', label: 'Marketing · Promo' },
  { tld: 'luxury', category: 'new_gtld', label: 'Brand · Lusso', popular: true },
  { tld: 'fashion', category: 'new_gtld', label: 'Brand · Moda' },
  { tld: 'moda', category: 'new_gtld', label: 'Brand · Moda (IT/ES)' },
  { tld: 'style', category: 'new_gtld', label: 'Brand · Stile' },
  { tld: 'beauty', category: 'new_gtld', label: 'Brand · Beauty' },
  { tld: 'jewelry', category: 'new_gtld', label: 'Brand · Gioielleria' },
  { tld: 'watch', category: 'new_gtld', label: 'Brand · Orologeria' },
  { tld: 'wine', category: 'new_gtld', label: 'Food · Vino' },
  { tld: 'food', category: 'new_gtld', label: 'Food · Alimentare' },
  { tld: 'coffee', category: 'new_gtld', label: 'Food · Caffè' },
  { tld: 'cafe', category: 'new_gtld', label: 'Food · Caffetteria' },
  { tld: 'restaurant', category: 'new_gtld', label: 'Food · Ristorazione' },
  { tld: 'pizza', category: 'new_gtld', label: 'Food · Pizza' },
  { tld: 'beer', category: 'new_gtld', label: 'Food · Birra' },
  { tld: 'bar', category: 'new_gtld', label: 'Food · Bar' },

  // Business, Corporate & Finance
  { tld: 'agency', category: 'new_gtld', label: 'Corporate · Agenzia', popular: true },
  { tld: 'studio', category: 'new_gtld', label: 'Corporate · Studio', popular: true },
  { tld: 'group', category: 'new_gtld', label: 'Corporate · Gruppo', popular: true },
  { tld: 'global', category: 'new_gtld', label: 'Corporate · Globale', popular: true },
  { tld: 'srl', category: 'new_gtld', label: 'Corporate · S.r.l.', popular: true },
  { tld: 'gmbh', category: 'new_gtld', label: 'Corporate · GmbH' },
  { tld: 'inc', category: 'new_gtld', label: 'Corporate · Inc.' },
  { tld: 'llc', category: 'new_gtld', label: 'Corporate · LLC' },
  { tld: 'ltd', category: 'new_gtld', label: 'Corporate · Ltd.' },
  { tld: 'company', category: 'new_gtld', label: 'Corporate · Azienda' },
  { tld: 'world', category: 'new_gtld', label: 'Corporate · Mondo' },
  { tld: 'international', category: 'new_gtld', label: 'Corporate · Internazionale' },
  { tld: 'solutions', category: 'new_gtld', label: 'Business · Soluzioni', popular: true },
  { tld: 'services', category: 'new_gtld', label: 'Business · Servizi' },
  { tld: 'consulting', category: 'new_gtld', label: 'Business · Consulenza' },
  { tld: 'partners', category: 'new_gtld', label: 'Business · Partner' },
  { tld: 'expert', category: 'new_gtld', label: 'Business · Esperti' },
  { tld: 'enterprises', category: 'new_gtld', label: 'Business · Imprese' },
  { tld: 'management', category: 'new_gtld', label: 'Business · Management' },
  { tld: 'marketing', category: 'new_gtld', label: 'Business · Marketing' },
  { tld: 'holdings', category: 'new_gtld', label: 'Finanza · Holding' },
  { tld: 'ventures', category: 'new_gtld', label: 'Finanza · Ventures' },
  { tld: 'capital', category: 'new_gtld', label: 'Finanza · Capital' },
  { tld: 'finance', category: 'new_gtld', label: 'Finanza' },
  { tld: 'fund', category: 'new_gtld', label: 'Finanza · Fondi' },
  { tld: 'invest', category: 'new_gtld', label: 'Finanza · Investimenti' },
  { tld: 'financial', category: 'new_gtld', label: 'Finanza · Servizi finanziari' },
  { tld: 'insure', category: 'new_gtld', label: 'Finanza · Assicurazioni' },
  { tld: 'tax', category: 'new_gtld', label: 'Professioni · Fiscale' },
  { tld: 'legal', category: 'new_gtld', label: 'Professioni · Legale' },
  { tld: 'law', category: 'new_gtld', label: 'Professioni · Studi Legali' },
  { tld: 'work', category: 'new_gtld', label: 'Business · Lavoro' },
  { tld: 'works', category: 'new_gtld', label: 'Business · Opere/Progetti' },
  { tld: 'team', category: 'new_gtld', label: 'Business · Team' },
  { tld: 'careers', category: 'new_gtld', label: 'Business · Carriere' },

  // Design, Media & Publishing
  { tld: 'design', category: 'new_gtld', label: 'Creatività · Design', popular: true },
  { tld: 'art', category: 'new_gtld', label: 'Creatività · Arte', popular: true },
  { tld: 'media', category: 'new_gtld', label: 'Media · Comunicazione', popular: true },
  { tld: 'news', category: 'new_gtld', label: 'Media · Notizie' },
  { tld: 'blog', category: 'new_gtld', label: 'Media · Blog' },
  { tld: 'press', category: 'new_gtld', label: 'Media · Stampa' },
  { tld: 'live', category: 'new_gtld', label: 'Media · Live', popular: true },
  { tld: 'video', category: 'new_gtld', label: 'Media · Video' },
  { tld: 'music', category: 'new_gtld', label: 'Media · Musica' },
  { tld: 'film', category: 'new_gtld', label: 'Media · Cinema' },
  { tld: 'movie', category: 'new_gtld', label: 'Media · Film' },
  { tld: 'show', category: 'new_gtld', label: 'Media · Spettacolo' },
  { tld: 'stream', category: 'new_gtld', label: 'Media · Streaming' },
  { tld: 'photo', category: 'new_gtld', label: 'Creatività · Foto' },
  { tld: 'photography', category: 'new_gtld', label: 'Creatività · Fotografia' },
  { tld: 'gallery', category: 'new_gtld', label: 'Creatività · Galleria' },
  { tld: 'graphics', category: 'new_gtld', label: 'Creatività · Grafica' },
  { tld: 'ink', category: 'new_gtld', label: 'Creatività · Ink' },

  // Real Estate, Industry, Mobility & Green
  { tld: 'estate', category: 'new_gtld', label: 'Immobiliare · Estate' },
  { tld: 'property', category: 'new_gtld', label: 'Immobiliare · Property' },
  { tld: 'realty', category: 'new_gtld', label: 'Immobiliare · Realty' },
  { tld: 'homes', category: 'new_gtld', label: 'Immobiliare · Case' },
  { tld: 'house', category: 'new_gtld', label: 'Immobiliare · House' },
  { tld: 'immo', category: 'new_gtld', label: 'Immobiliare · Immo' },
  { tld: 'build', category: 'new_gtld', label: 'Industria · Edilizia' },
  { tld: 'construction', category: 'new_gtld', label: 'Industria · Costruzioni' },
  { tld: 'engineering', category: 'new_gtld', label: 'Industria · Ingegneria' },
  { tld: 'architect', category: 'new_gtld', label: 'Industria · Architettura' },
  { tld: 'energy', category: 'new_gtld', label: 'Energia' },
  { tld: 'solar', category: 'new_gtld', label: 'Energia · Solare' },
  { tld: 'eco', category: 'new_gtld', label: 'Sostenibilità · Eco' },
  { tld: 'green', category: 'new_gtld', label: 'Sostenibilità · Green' },
  { tld: 'bio', category: 'new_gtld', label: 'Sostenibilità · Bio' },
  { tld: 'auto', category: 'new_gtld', label: 'Automotive · Auto' },
  { tld: 'car', category: 'new_gtld', label: 'Automotive · Car' },
  { tld: 'cars', category: 'new_gtld', label: 'Automotive · Cars' },
  { tld: 'farm', category: 'new_gtld', label: 'Agricoltura · Farm' },

  // Health, Education, Travel & Community
  { tld: 'health', category: 'new_gtld', label: 'Salute · Health' },
  { tld: 'care', category: 'new_gtld', label: 'Salute · Care' },
  { tld: 'clinic', category: 'new_gtld', label: 'Salute · Clinica' },
  { tld: 'dental', category: 'new_gtld', label: 'Salute · Odontoiatria' },
  { tld: 'medical', category: 'new_gtld', label: 'Salute · Medico' },
  { tld: 'pharmacy', category: 'new_gtld', label: 'Salute · Farmacia' },
  { tld: 'fit', category: 'new_gtld', label: 'Sport · Fitness' },
  { tld: 'fitness', category: 'new_gtld', label: 'Sport · Fitness' },
  { tld: 'sport', category: 'new_gtld', label: 'Sport' },
  { tld: 'run', category: 'new_gtld', label: 'Sport · Running' },
  { tld: 'golf', category: 'new_gtld', label: 'Sport · Golf' },
  { tld: 'hotel', category: 'new_gtld', label: 'Turismo · Hotel' },
  { tld: 'tours', category: 'new_gtld', label: 'Turismo · Tour' },
  { tld: 'flights', category: 'new_gtld', label: 'Turismo · Voli' },
  { tld: 'vacations', category: 'new_gtld', label: 'Turismo · Vacanze' },
  { tld: 'events', category: 'new_gtld', label: 'Eventi' },
  { tld: 'tickets', category: 'new_gtld', label: 'Eventi · Biglietteria' },
  { tld: 'academy', category: 'new_gtld', label: 'Formazione · Academy' },
  { tld: 'education', category: 'new_gtld', label: 'Formazione · Education' },
  { tld: 'school', category: 'new_gtld', label: 'Formazione · Scuola' },
  { tld: 'university', category: 'new_gtld', label: 'Formazione · Università' },
  { tld: 'courses', category: 'new_gtld', label: 'Formazione · Corsi' },
  { tld: 'training', category: 'new_gtld', label: 'Formazione · Training' },
  { tld: 'club', category: 'new_gtld', label: 'Community · Club', popular: true },
  { tld: 'vip', category: 'new_gtld', label: 'Community · VIP', popular: true },
  { tld: 'top', category: 'new_gtld', label: 'Generico · Top' },
  { tld: 'one', category: 'new_gtld', label: 'Generico · One' },
  { tld: 'plus', category: 'new_gtld', label: 'Generico · Plus' },
  { tld: 'today', category: 'new_gtld', label: 'Generico · Today' },
  { tld: 'now', category: 'new_gtld', label: 'Generico · Now' },
  { tld: 'zone', category: 'new_gtld', label: 'Generico · Zone' },
  { tld: 'center', category: 'new_gtld', label: 'Generico · Center' },
  { tld: 'life', category: 'new_gtld', label: 'Lifestyle · Life' },
  { tld: 'love', category: 'new_gtld', label: 'Lifestyle · Love' },
  { tld: 'family', category: 'new_gtld', label: 'Lifestyle · Famiglia' },
  { tld: 'fun', category: 'new_gtld', label: 'Intrattenimento · Fun' },
  { tld: 'games', category: 'new_gtld', label: 'Intrattenimento · Giochi' },
  { tld: 'play', category: 'new_gtld', label: 'Intrattenimento · Play' },
  { tld: 'social', category: 'new_gtld', label: 'Community · Social' },
  { tld: 'community', category: 'new_gtld', label: 'Community' },
  { tld: 'chat', category: 'new_gtld', label: 'Community · Chat' },
  { tld: 'pet', category: 'new_gtld', label: 'Animali · Pet' },
  { tld: 'vet', category: 'new_gtld', label: 'Animali · Veterinaria' },

  // Geo New gTLD
  { tld: 'swiss', category: 'new_gtld', label: 'Geo · Svizzera' },
  { tld: 'berlin', category: 'new_gtld', label: 'Geo · Berlino' },
  { tld: 'paris', category: 'new_gtld', label: 'Geo · Parigi' },
  { tld: 'london', category: 'new_gtld', label: 'Geo · Londra' },
  { tld: 'nyc', category: 'new_gtld', label: 'Geo · New York' },
  { tld: 'tokyo', category: 'new_gtld', label: 'Geo · Tokyo' },
  { tld: 'miami', category: 'new_gtld', label: 'Geo · Miami' },
  { tld: 'vegas', category: 'new_gtld', label: 'Geo · Las Vegas' },
  { tld: 'amsterdam', category: 'new_gtld', label: 'Geo · Amsterdam' },
  { tld: 'barcelona', category: 'new_gtld', label: 'Geo · Barcellona' },
  { tld: 'madrid', category: 'new_gtld', label: 'Geo · Madrid' },
  { tld: 'wien', category: 'new_gtld', label: 'Geo · Vienna' },
  { tld: 'bayern', category: 'new_gtld', label: 'Geo · Baviera' },
  { tld: 'hamburg', category: 'new_gtld', label: 'Geo · Amburgo' },
  { tld: 'scot', category: 'new_gtld', label: 'Geo · Scozia' },
  { tld: 'wales', category: 'new_gtld', label: 'Geo · Galles' },
  { tld: 'quebec', category: 'new_gtld', label: 'Geo · Québec' },
  { tld: 'sydney', category: 'new_gtld', label: 'Geo · Sydney' },
  { tld: 'melbourne', category: 'new_gtld', label: 'Geo · Melbourne' },
  { tld: 'africa', category: 'new_gtld', label: 'Geo · Africa' },
  { tld: 'lat', category: 'new_gtld', label: 'Geo · America Latina' },
  { tld: 'kiwi', category: 'new_gtld', label: 'Geo · Nuova Zelanda' },
];

export const TLD_MAP: Record<string, TldEntry> = Object.fromEntries(
  TLD_CATALOG.map((entry) => [entry.tld, entry])
);

export function getTldsByCategory(category: TldCategoryId): TldEntry[] {
  return TLD_CATALOG.filter((entry) => entry.category === category);
}

export function getCategoryLabel(category: TldCategoryId): string {
  return TLD_CATEGORIES.find((c) => c.id === category)?.shortName ?? category;
}

export function getClientCategoryLabel(category: TldCategoryId): string {
  switch (category) {
    case 'generic':
      return 'Generico';
    case 'europe':
      return 'Europa';
    case 'americas':
      return 'America';
    case 'asia':
      return 'Asia';
    case 'oceania':
      return 'Oceania';
    case 'africa':
      return 'Africa';
    case 'new_gtld':
      return 'New gTLD';
  }
}

export function formatClientWhoisText(result: {
  status: string;
  whoisOverride?: string;
  registrar?: string;
  expiresAt?: string;
  registrant?: {
    name?: string;
    organization?: string;
    country?: string;
    privacyProtected?: boolean;
  };
}): string {
  if (typeof result.whoisOverride === 'string') {
    return result.whoisOverride;
  }

  if (result.status === 'available') {
    return '';
  }

  const parts: string[] = [];
  const isRedacted = (v?: string) =>
    Boolean(v && /redacted|privacy|data protected|gdpr|not disclosed|not displayed|statutory masking|withheld/i.test(v));

  const cleanOrg = result.registrant?.organization && !isRedacted(result.registrant.organization)
    ? result.registrant.organization.trim()
    : '';
  const cleanName = result.registrant?.name && !isRedacted(result.registrant.name)
    ? result.registrant.name.trim()
    : '';
  const country = result.registrant?.country?.trim() || '';

  if (cleanOrg || cleanName) {
    const holder = cleanOrg && cleanName && cleanOrg.toLowerCase() !== cleanName.toLowerCase()
      ? `${cleanOrg} (${cleanName})`
      : cleanOrg || cleanName;
    parts.push(`Titolare: ${holder}${country ? ` [${country}]` : ''}`);
  } else if (result.registrant?.privacyProtected) {
    parts.push('Anonimato / Privacy GDPR');
  } else if (result.status === 'reserved') {
    parts.push('Riservato dal registry');
  } else if (result.status === 'registered') {
    parts.push('Titolare non esposto pubblicamente');
  }

  if (result.registrar?.trim()) {
    parts.push(`Registrar: ${result.registrar.trim()}`);
  }

  if (result.expiresAt?.trim()) {
    const dateStr = result.expiresAt.trim().slice(0, 10);
    parts.push(`Scadenza: ${dateStr}`);
  }

  return parts.join(' · ');
}

export function inferCategoryForTld(tld: string): TldCategoryId {
  const clean = tld.toLowerCase().replace(/^\./, '');
  if (TLD_MAP[clean]) return TLD_MAP[clean].category;
  // Un TLD non nel catalogo curato con >2 caratteri è tipicamente un New gTLD IANA
  if (clean.length > 2 && !clean.includes('.')) return 'new_gtld';
  return 'generic';
}
