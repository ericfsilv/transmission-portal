/* ═══════════════════════════════
   NETWORK TOPOLOGY — DWDM sites & spans
   Transcribed from the vendor NMS maps (Infinera, Padtec, Ciena) and
   checked against the "Tely DWDM Network" KMZ (v4), which also brought the
   third-party channels.
   role: 'roadm' | 'terminal' | 'ola' (from the NMS icons / team input).
   Coordinates come from the KMZ POPs / fiber ends (OLAs sit on the fiber);
   `approx: true` marks sites whose city was inferred from the site code —
   drag them into place on the map ("Ajustar posições") and the new position
   is saved server-side.
   ═══════════════════════════════ */

/* terceiros = capacity bought from another carrier: the carrier goes in the link's `provider` */
var NET_VENDORS = {
  infinera:  { label: 'Infinera',  color: '#2563eb' },
  padtec:    { label: 'Padtec',    color: '#f97316' },
  ciena:     { label: 'Ciena',     color: '#dc2626' },
  terceiros: { label: 'Terceiros', color: '#7c3aed' }
};

var NET_SITES = [
  /* ── Nordeste — Infinera backbone ── */
  { id: 'CE-FLA-A01', city: 'Fortaleza',            uf: 'CE', role: 'terminal', lat: -3.75287, lng: -38.52838 },
  { id: 'CE-BBB-A01', city: 'Beberibe',             uf: 'CE', role: 'ola', lat: -4.18692, lng: -38.13582 },
  { id: 'CE-ACA-A01', city: 'Aracati',              uf: 'CE', role: 'ola', lat: -4.57404, lng: -37.76360 },
  { id: 'RN-MRO-A01', city: 'Mossoró',         uf: 'RN', role: 'terminal', lat: -5.15113, lng: -37.34781 },
  { id: 'RN-ACU-A01', city: 'Açu',             uf: 'RN', role: 'terminal', lat: -5.57635, lng: -36.91907 },
  { id: 'RN-CIC-A02', city: 'Caicó',           uf: 'RN', role: 'terminal', lat: -6.46220, lng: -37.09435 },
  { id: 'PB-SLZ-A01', city: 'Santa Luzia',          uf: 'PB', role: 'terminal', lat: -6.87620, lng: -36.93357 },
  { id: 'PB-SOD-A01', city: 'Soledade',             uf: 'PB', role: 'ola', lat: -7.06653, lng: -36.36016 },
  { id: 'PB-CGE-A01', city: 'Campina Grande',       uf: 'PB', role: 'terminal', lat: -7.21783, lng: -35.88350 },
  { id: 'PE-CRU-A03', city: 'Caruaru',              uf: 'PE', role: 'terminal', lat: -8.29999, lng: -35.97484 },
  { id: 'PE-GUS-A01', city: 'Garanhuns',            uf: 'PE', role: 'terminal', lat: -8.88250, lng: -36.49750 },
  { id: 'PE-QPA-A01', city: 'Quipapá',         uf: 'PE', role: 'terminal', lat: -8.81260, lng: -36.01240 },
  { id: 'AL-AIR-A01', city: 'Arapiraca',            uf: 'AL', role: 'terminal', lat: -9.74744, lng: -36.65568 },
  { id: 'AL-MCO-A01', city: 'Maceió',          uf: 'AL', role: 'terminal', lat: -9.64984, lng: -35.70895 },
  { id: 'AL-OUB-A01', city: 'Ouro Branco',          uf: 'AL', role: 'ola', lat: -9.14329, lng: -37.35190 },
  { id: 'BA-PAF-A01', city: 'Paulo Afonso',         uf: 'BA', role: 'terminal', lat: -9.43440, lng: -38.20120 },
  { id: 'BA-JRO-A01', city: 'Jeremoabo',            uf: 'BA', role: 'ola', lat: -10.06836, lng: -38.34232 },
  { id: 'BA-RBP-A01', city: 'Ribeira do Pombal',    uf: 'BA', role: 'ola', lat: -10.82409, lng: -38.54402 },
  { id: 'BA-SEH-A01', city: 'Serrinha',             uf: 'BA', role: 'ola', lat: -11.66501, lng: -39.00074 },
  { id: 'BA-FSA-A01', city: 'Feira de Santana',     uf: 'BA', role: 'terminal', lat: -12.24142, lng: -38.94845 },
  { id: 'BA-SDR-A01', city: 'Salvador',             uf: 'BA', role: 'terminal', lat: -12.98803, lng: -38.46670 },
  { id: 'CE-JNE-A01', city: 'Juazeiro do Norte',    uf: 'CE', role: 'terminal', lat: -7.22814, lng: -39.31154 },
  { id: 'CE-LVM-A01', city: 'Lavras da Mangabeira', uf: 'CE', role: 'ola', lat: -6.75340, lng: -38.97787 },
  { id: 'PB-SZA-A01', city: 'Sousa',                uf: 'PB', role: 'terminal', lat: -6.77165, lng: -38.23571 },
  { id: 'PB-SBTP-A01', city: 'São Bentinho',   uf: 'PB', role: 'ola', lat: -6.8958,  lng: -37.7253 },

  /* ── Ceará interior — Padtec ── */
  { id: 'CE-FLA-A04', city: 'Fortaleza (V.Tal)',    uf: 'CE', role: 'terminal', lat: -3.73476, lng: -38.45789 },
  { id: 'CE-PJS-A01', city: 'Pacajus',              uf: 'CE', role: 'ola', lat: -4.17838, lng: -38.49171 },
  { id: 'CE-OCR-A01', city: 'Ocara',                uf: 'CE', role: 'terminal', lat: -4.4908,  lng: -38.5967 },
  { id: 'CE-MVA-A01', city: 'Morada Nova',          uf: 'CE', role: 'terminal', lat: -5.10441, lng: -38.36945 },
  { id: 'CE-JGE-A01', city: 'Jaguaribe',            uf: 'CE', role: 'terminal', lat: -5.90550, lng: -38.62426 },
  { id: 'CE-JAG-A01', city: 'Jaguaretama',          uf: 'CE', role: 'terminal', lat: -5.59747, lng: -38.75646 },
  { id: 'RN-PFR-A01', city: 'Pau dos Ferros',       uf: 'RN', role: 'terminal', lat: -6.11297, lng: -38.20447 },

  /* ── Sudeste — Padtec (MG x RJ) ── */
  { id: 'MG-CEM-A01', city: 'Contagem',             uf: 'MG', role: 'roadm', lat: -19.93039, lng: -44.06145 },
  { id: 'MG-IIE-A01', city: 'Ibirité',         uf: 'MG', role: 'ola', lat: -20.00687, lng: -44.12286 },
  { id: 'MG-SUW-A01', city: 'São Brás do Suaçuí', uf: 'MG', role: 'ola', lat: -20.62052, lng: -43.93224 },
  { id: 'MG-JZF-A01', city: 'Juiz de Fora',         uf: 'MG', role: 'roadm', lat: -21.71349, lng: -43.49073 },
  { id: 'RJ-DQX-A01', city: 'Duque de Caxias',      uf: 'RJ', role: 'roadm', lat: -22.69727, lng: -43.27366 },

  /* ── Sudeste — Ciena (SP x RJ) ── */
  { id: 'SP-LNA-A01', city: 'Lorena',               uf: 'SP', role: 'ola', lat: -22.79232, lng: -45.08736 },
  { id: 'SP-SJC-A01', city: 'São José dos Campos', uf: 'SP', role: 'ola', lat: -23.20088, lng: -45.78524 },
  { id: 'SP-MCZ-A01', city: 'Mogi das Cruzes',      uf: 'SP', role: 'ola', lat: -23.50828, lng: -46.19828 },
  { id: 'SP-SPO-A02', city: 'São Paulo (PIAF)', uf: 'SP', role: 'terminal', lat: -23.59963, lng: -46.67787 },
  { id: 'SP-SPB-A01', city: 'Santana de Parnaíba (Equinix SP3)', uf: 'SP', role: 'roadm', lat: -23.46624, lng: -46.86328,
    addr: 'Av. Marcos Penteado de Ulhôa Rodrigues, 249 - Santana de Parnaíba/SP' },
  /* ── São Paulo — Padtec ring (Mega Telecom circuits) ── */
  { id: 'SP-SPO-A01', city: 'São Paulo (Eletronet)', uf: 'SP', role: 'roadm', lat: -23.63243, lng: -46.71224,
    addr: 'Av. Alfredo Egídio de Souza Aranha, 100 - Vila Cruzeiro, São Paulo/SP - 04726-170' },
  { id: 'SP-BRE-A02', city: 'Barueri (Equinix SP4)', uf: 'SP', role: 'roadm', lat: -23.49392, lng: -46.80979,
    addr: 'Av. Ceci, 1900 - Tamboré, Barueri/SP - 06460-120' },
  { id: 'SP-BRE-A01', city: 'Barueri (Equinix SP2)', uf: 'SP', role: 'roadm', lat: -23.50258, lng: -46.82711,
    addr: 'Alameda Araguaia, 3641 - Tamboré, Barueri/SP - 06455-000' },
  { id: 'SP-COA-A01', city: 'Cotia (Cirion SAO1)', uf: 'SP', role: 'roadm', lat: -23.59785, lng: -46.84879,
    addr: 'Av. Eid Mansur, 666 (Rod. Raposo Tavares, km 25) - Cotia/SP - 06708-070' },

  { id: 'RJ-BMA-A01', city: 'Barra Mansa',          uf: 'RJ', role: 'ola', lat: -22.59022, lng: -44.17057 },
  { id: 'RJ-RJO-A01', city: 'Rio de Janeiro (Equinix RJ2)', uf: 'RJ', role: 'terminal', lat: -22.87131, lng: -43.27286,
    addr: 'Estr. Adhemar Bebiano, 1380 - Del Castilho, Rio de Janeiro/RJ' },
  { id: 'RJ-RJO-A02', city: 'Rio de Janeiro (V.Tal Vargem Pequena)', uf: 'RJ', role: 'terminal', lat: -22.99115, lng: -43.44525,
    addr: 'Estr. dos Bandeirantes, 12742 - Vargem Pequena, Rio de Janeiro/RJ - 22783-112' },
  { id: 'RJ-RJO-A03', city: 'Rio de Janeiro (Cirion CTL)', uf: 'RJ', role: 'terminal', lat: -22.9026, lng: -43.213,
    addr: 'Av. Pedro II, 329 - São Cristóvão, Rio de Janeiro/RJ - 20941-070' },
  { id: 'RJ-RJO-A04', city: 'São João de Meriti (Scala)', uf: 'RJ', role: 'terminal', lat: -22.798, lng: -43.3572,
    addr: 'Rod. Pres. Dutra, 4656 - Venda Velha, São João de Meriti/RJ' },

  /* ── Nordeste — Padtec (Campina Grande x João Pessoa x Recife) ── */
  { id: 'PB-JPA-A01', city: 'João Pessoa',          uf: 'PB', role: 'terminal', lat: -7.11571, lng: -34.87974 },
  { id: 'PE-RCE-A01', city: 'Recife',               uf: 'PE', role: 'terminal', lat: -8.11555, lng: -34.90712 },

  /* ── Terceiros — POPs onde terminam os canais de outras operadoras (KMZ "3rd Party Channels") ── */
  { id: 'SE-AJU-A01', city: 'Aracaju',              uf: 'SE', role: 'terminal', lat: -10.91624, lng: -37.04941 },
  { id: 'PE-SGI-A01', city: 'Salgueiro',            uf: 'PE', role: 'terminal', lat: -8.05816, lng: -39.13538 },
  { id: 'PE-PTA-A01', city: 'Petrolina',            uf: 'PE', role: 'terminal', lat: -9.39594, lng: -40.48865 },
  { id: 'RN-NTL-A01', city: 'Natal',                uf: 'RN', role: 'terminal', lat: -5.78971, lng: -35.20234 },
  { id: 'AL-DGA-A01', city: 'Delmiro Gouveia (TIM)', uf: 'AL', role: 'terminal', lat: -9.40633, lng: -38.18797 },
  { id: 'BA-SDR-A05', city: 'Salvador (TIM ESU)',   uf: 'BA', role: 'terminal', lat: -12.96771, lng: -38.50971 },
  { id: 'CE-FLA-A08', city: 'Fortaleza (TIM BST)',  uf: 'CE', role: 'terminal', lat: -3.74626, lng: -38.51001 },
  /* no site code in the KMZ for these two — ids named after the POP */
  { id: 'BA-TELXIUS-SDR',  city: 'Salvador (CLS Telxius)',       uf: 'BA', role: 'terminal', lat: -12.93273, lng: -38.32872 },
  { id: 'MG-TIM-FLORESTA', city: 'Belo Horizonte (TIM Floresta)', uf: 'MG', role: 'terminal', lat: -19.9196, lng: -43.93055 }
];

/* provider = fiber owner, circuit = provider's designator, km = span length (when known from the NMS map) */
var NET_LINKS = [
  /* Infinera */
  { id: 'inf-fla-bbb',  vendor: 'infinera', a: 'CE-FLA-A01',  b: 'CE-BBB-A01' },
  { id: 'inf-bbb-aca',  vendor: 'infinera', a: 'CE-BBB-A01',  b: 'CE-ACA-A01' },
  { id: 'inf-aca-mro',  vendor: 'infinera', a: 'CE-ACA-A01',  b: 'RN-MRO-A01' },
  { id: 'inf-mro-acu',  vendor: 'infinera', a: 'RN-MRO-A01',  b: 'RN-ACU-A01' },
  { id: 'inf-acu-cic',  vendor: 'infinera', a: 'RN-ACU-A01',  b: 'RN-CIC-A02' },
  { id: 'inf-cic-slz',  vendor: 'infinera', a: 'RN-CIC-A02',  b: 'PB-SLZ-A01' },
  { id: 'inf-jne-lvm',  vendor: 'infinera', a: 'CE-JNE-A01',  b: 'CE-LVM-A01' },
  { id: 'inf-lvm-sza',  vendor: 'infinera', a: 'CE-LVM-A01',  b: 'PB-SZA-A01' },
  { id: 'inf-sza-sbtp', vendor: 'infinera', a: 'PB-SZA-A01',  b: 'PB-SBTP-A01' },
  { id: 'inf-sbtp-slz', vendor: 'infinera', a: 'PB-SBTP-A01', b: 'PB-SLZ-A01' },
  { id: 'inf-slz-sod',  vendor: 'infinera', a: 'PB-SLZ-A01',  b: 'PB-SOD-A01' },
  { id: 'inf-sod-cge',  vendor: 'infinera', a: 'PB-SOD-A01',  b: 'PB-CGE-A01' },
  { id: 'inf-cge-cru',  vendor: 'infinera', a: 'PB-CGE-A01',  b: 'PE-CRU-A03' },
  { id: 'inf-cru-gus',  vendor: 'infinera', a: 'PE-CRU-A03',  b: 'PE-GUS-A01' },
  { id: 'inf-cru-qpa',  vendor: 'infinera', a: 'PE-CRU-A03',  b: 'PE-QPA-A01' },
  { id: 'inf-gus-qpa',  vendor: 'infinera', a: 'PE-GUS-A01',  b: 'PE-QPA-A01' },
  { id: 'inf-gus-air',  vendor: 'infinera', a: 'PE-GUS-A01',  b: 'AL-AIR-A01' },
  { id: 'inf-qpa-mco',  vendor: 'infinera', a: 'PE-QPA-A01',  b: 'AL-MCO-A01' },
  { id: 'inf-gus-oub',  vendor: 'infinera', a: 'PE-GUS-A01',  b: 'AL-OUB-A01' },
  { id: 'inf-oub-paf',  vendor: 'infinera', a: 'AL-OUB-A01',  b: 'BA-PAF-A01' },
  { id: 'inf-paf-jro',  vendor: 'infinera', a: 'BA-PAF-A01',  b: 'BA-JRO-A01' },
  { id: 'inf-jro-rbp',  vendor: 'infinera', a: 'BA-JRO-A01',  b: 'BA-RBP-A01' },
  { id: 'inf-rbp-seh',  vendor: 'infinera', a: 'BA-RBP-A01',  b: 'BA-SEH-A01' },
  { id: 'inf-seh-fsa',  vendor: 'infinera', a: 'BA-SEH-A01',  b: 'BA-FSA-A01' },
  { id: 'inf-fsa-sdr',  vendor: 'infinera', a: 'BA-FSA-A01',  b: 'BA-SDR-A01' },

  /* Padtec — Ceará */
  { id: 'pad-fla-pjs',  vendor: 'padtec', a: 'CE-FLA-A04', b: 'CE-PJS-A01' },
  { id: 'pad-pjs-ocr',  vendor: 'padtec', a: 'CE-PJS-A01', b: 'CE-OCR-A01' },
  { id: 'pad-ocr-mva',  vendor: 'padtec', a: 'CE-OCR-A01', b: 'CE-MVA-A01' },
  { id: 'pad-mva-jag',  vendor: 'padtec', a: 'CE-MVA-A01', b: 'CE-JAG-A01' },
  { id: 'pad-jag-jge',  vendor: 'padtec', a: 'CE-JAG-A01', b: 'CE-JGE-A01' },
  { id: 'pad-jge-pfr',  vendor: 'padtec', a: 'CE-JGE-A01', b: 'RN-PFR-A01' },
  { id: 'pad-pfr-sza',  vendor: 'padtec', a: 'RN-PFR-A01', b: 'PB-SZA-A01' },

  /* Padtec — Rio de Janeiro x Contagem */
  { id: 'pad-cem-iie-century', vendor: 'padtec', a: 'MG-CEM-A01', b: 'MG-IIE-A01', provider: 'Century', km: 23.55 },
  { id: 'pad-cem-iie-algar',   vendor: 'padtec', a: 'MG-CEM-A01', b: 'MG-IIE-A01', provider: 'Algar',   km: 21 },
  { id: 'pad-iie-suw',         vendor: 'padtec', a: 'MG-IIE-A01', b: 'MG-SUW-A01', provider: 'Algar',   km: 88.172 },
  { id: 'pad-suw-jzf',         vendor: 'padtec', a: 'MG-SUW-A01', b: 'MG-JZF-A01', provider: 'Algar',   km: 145 },
  { id: 'pad-jzf-dqx',         vendor: 'padtec', a: 'MG-JZF-A01', b: 'RJ-DQX-A01', provider: 'Algar',   km: 117.23 },

  /* Padtec — anel São Paulo (Mega Telecom) */
  { id: 'pad-spo1-bre2', vendor: 'padtec', a: 'SP-SPO-A01', b: 'SP-BRE-A02', provider: 'Mega Telecom', circuit: 'CT25329CIR05' },
  { id: 'pad-bre2-spb',  vendor: 'padtec', a: 'SP-BRE-A02', b: 'SP-SPB-A01', provider: 'Mega Telecom', circuit: 'CT25329CIR01' },
  { id: 'pad-spb-bre1',  vendor: 'padtec', a: 'SP-SPB-A01', b: 'SP-BRE-A01', provider: 'Mega Telecom', circuit: 'CT25329CIR02' },
  { id: 'pad-bre1-coa',  vendor: 'padtec', a: 'SP-BRE-A01', b: 'SP-COA-A01', provider: 'Mega Telecom', circuit: 'CT25329CIR03' },
  { id: 'pad-coa-spo1',  vendor: 'padtec', a: 'SP-COA-A01', b: 'SP-SPO-A01', provider: 'Mega Telecom', circuit: 'CT25329CIR04' },

  /* Ciena — São Paulo x Rio */
  { id: 'cie-lna-sjc',        vendor: 'ciena', a: 'SP-LNA-A01', b: 'SP-SJC-A01', km: 100 },
  { id: 'cie-sjc-mcz',        vendor: 'ciena', a: 'SP-SJC-A01', b: 'SP-MCZ-A01', km: 78 },
  { id: 'cie-mcz-spo-algar',  vendor: 'ciena', a: 'SP-MCZ-A01', b: 'SP-SPO-A02', provider: 'Algar', km: 92 },
  { id: 'cie-mcz-spo-claro',  vendor: 'ciena', a: 'SP-MCZ-A01', b: 'SP-SPO-A02', provider: 'Claro', km: 98 },
  { id: 'cie-spo-spb-algar',  vendor: 'ciena', a: 'SP-SPO-A02', b: 'SP-SPB-A01', provider: 'Algar', km: 55 },
  { id: 'cie-spo-spb-upix',   vendor: 'ciena', a: 'SP-SPO-A02', b: 'SP-SPB-A01', provider: 'UPIX',  km: 58 },
  { id: 'cie-lna-bma',        vendor: 'ciena', a: 'SP-LNA-A01', b: 'RJ-BMA-A01', km: 120 },
  { id: 'cie-bma-dqx',        vendor: 'ciena', a: 'RJ-BMA-A01', b: 'RJ-DQX-A01', km: 122 },
  { id: 'cie-dqx-rjo-algar',  vendor: 'ciena', a: 'RJ-DQX-A01', b: 'RJ-RJO-A01', provider: 'Algar', km: 44.473 },
  { id: 'cie-dqx-rjo-altarede', vendor: 'ciena', a: 'RJ-DQX-A01', b: 'RJ-RJO-A01', provider: 'Altarede / Corelink / Telmais', km: 42.252 },
  { id: 'cie-rjo1-rjo2-claro', vendor: 'ciena', a: 'RJ-RJO-A01', b: 'RJ-RJO-A02', provider: 'Claro', km: 57.3 },
  { id: 'cie-rjo1-rjo2-algar', vendor: 'ciena', a: 'RJ-RJO-A01', b: 'RJ-RJO-A02', provider: 'Algar', km: 52.8 },
  { id: 'cie-rjo3-rjo4-a',    vendor: 'ciena', a: 'RJ-RJO-A03', b: 'RJ-RJO-A04', label: 'Rota 1' },
  { id: 'cie-rjo3-rjo4-b',    vendor: 'ciena', a: 'RJ-RJO-A03', b: 'RJ-RJO-A04', label: 'Rota 2' },

  /* Padtec — Campina Grande x João Pessoa x Recife */
  { id: 'pad-cge-jpa', vendor: 'padtec', a: 'PB-CGE-A01', b: 'PB-JPA-A01' },
  { id: 'pad-jpa-rce', vendor: 'padtec', a: 'PB-JPA-A01', b: 'PE-RCE-A01' },

  /* Terceiros — provider = operadora dona do canal */
  { id: 'ter-air-mco-vivo',  vendor: 'terceiros', a: 'AL-AIR-A01', b: 'AL-MCO-A01', provider: 'Vivo' },
  { id: 'ter-air-aju-vcnet', vendor: 'terceiros', a: 'AL-AIR-A01', b: 'SE-AJU-A01', provider: 'VCNET' },
  { id: 'ter-air-aju-1tel',  vendor: 'terceiros', a: 'AL-AIR-A01', b: 'SE-AJU-A01', provider: '1TELECOM' },
  { id: 'ter-aju-sdr-vcnet', vendor: 'terceiros', a: 'SE-AJU-A01', b: 'BA-SDR-A01', provider: 'VCNET' },
  { id: 'ter-aju-sdr-2',     vendor: 'terceiros', a: 'SE-AJU-A01', b: 'BA-SDR-A01', label: 'operadora a confirmar' },
  { id: 'ter-fla8-dga-tim',  vendor: 'terceiros', a: 'CE-FLA-A08', b: 'AL-DGA-A01', provider: 'TIM', label: 'OPGW Paulo Afonso – Fortaleza' },
  { id: 'ter-dga-sdr5-tim',  vendor: 'terceiros', a: 'AL-DGA-A01', b: 'BA-SDR-A05', provider: 'TIM' },
  { id: 'ter-sdr5-bhe-tim',  vendor: 'terceiros', a: 'BA-SDR-A05', b: 'MG-TIM-FLORESTA', provider: 'TIM' },
  { id: 'ter-cem-bhe-tim-1', vendor: 'terceiros', a: 'MG-CEM-A01', b: 'MG-TIM-FLORESTA', provider: 'TIM', label: 'Rota 1' },
  { id: 'ter-cem-bhe-tim-2', vendor: 'terceiros', a: 'MG-CEM-A01', b: 'MG-TIM-FLORESTA', provider: 'TIM', label: 'Rota 2' },
  { id: 'ter-sdr-telxius-1', vendor: 'terceiros', a: 'BA-SDR-A01', b: 'BA-TELXIUS-SDR', provider: 'Softdados', label: 'Rota 1' },
  { id: 'ter-sdr-telxius-2', vendor: 'terceiros', a: 'BA-SDR-A01', b: 'BA-TELXIUS-SDR', provider: 'Softdados', label: 'Rota 2' },
  { id: 'ter-sgi-pta-atel',  vendor: 'terceiros', a: 'PE-SGI-A01', b: 'PE-PTA-A01', provider: 'ATEL' },
  { id: 'ter-paf-pta-atel',  vendor: 'terceiros', a: 'BA-PAF-A01', b: 'PE-PTA-A01', provider: 'ATEL' },
  { id: 'ter-jne-sgi-giga',  vendor: 'terceiros', a: 'CE-JNE-A01', b: 'PE-SGI-A01', provider: 'GIGA' },
  { id: 'ter-fla4-cge-giga', vendor: 'terceiros', a: 'CE-FLA-A04', b: 'PB-CGE-A01', provider: 'GIGA', label: 'ferrovia' },
  { id: 'ter-rce-cru-1tel',  vendor: 'terceiros', a: 'PE-RCE-A01', b: 'PE-CRU-A03', provider: '1TELECOM' },
  { id: 'ter-cru-sgi-1tel',  vendor: 'terceiros', a: 'PE-CRU-A03', b: 'PE-SGI-A01', provider: '1TELECOM' },
  { id: 'ter-ntl-jpa-1tel',  vendor: 'terceiros', a: 'RN-NTL-A01', b: 'PB-JPA-A01', provider: '1TELECOM' },
  { id: 'ter-fla-ntl-1tel',  vendor: 'terceiros', a: 'CE-FLA-A01', b: 'RN-NTL-A01', provider: '1TELECOM' }
];

/* who to call when a provider's span goes down (shown on the section panel) */
var NET_PROVIDERS = {
  'Mega Telecom': {
    email: 'noc@megatelecom.com.br',
    note: 'Em caso de indisponibilidade, acionar a Mega Telecom por e-mail informando o trecho inoperante e o respectivo designador.'
  }
};
