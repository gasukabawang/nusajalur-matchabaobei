// Photos of each trail's actual location, keyed by the backend trail id.
// Source: Wikimedia Commons (CC BY / CC BY-SA). File page = https://commons.wikimedia.org/wiki/File:<name>
const commons = (path: string) => `https://upload.wikimedia.org/wikipedia/commons/thumb/${path}`;

export const TRAIL_IMAGES: Record<string, string> = {
  // Bandung
  // File:Braga_Street_2023.jpg
  'trail-braga-heritage': commons('2/2a/Braga_Street_2023.jpg/960px-Braga_Street_2023.jpg'),
  // File:Street_outside_Cihapit_market,_Bandung_(1).jpg
  'trail-cihapit-kuliner': commons(
    'a/aa/Street_outside_Cihapit_market%2C_Bandung_%281%29.jpg/960px-Street_outside_Cihapit_market%2C_Bandung_%281%29.jpg',
  ),
  // File:Taman_Balai_Kota_Bandung.jpg
  'trail-perjuangan-bla': commons('f/ff/Taman_Balai_Kota_Bandung.jpg/960px-Taman_Balai_Kota_Bandung.jpg'),
  // File:A2613-ITB-Aula_barat_2.jpg
  'trail-arsitektur-ganeca': commons('a/a0/A2613-ITB-Aula_barat_2.jpg/960px-A2613-ITB-Aula_barat_2.jpg'),
  // File:Barisan_pepohonan.jpg (Tahura Djuanda pine canopy)
  'trail-dago-tahura': commons('4/47/Barisan_pepohonan.jpg/960px-Barisan_pepohonan.jpg'),
  // File:Kelenteng_Xie_Tian_Gong_1.jpg
  'trail-pecinan-cibadak': commons('2/27/Kelenteng_Xie_Tian_Gong_1.jpg/960px-Kelenteng_Xie_Tian_Gong_1.jpg'),

  // New Bandung trails
  // File:Gedung_Sate_Oktober_2024_-_Rahmatdenas.jpg
  'trail-gasibu-gedungsate': commons(
    '4/4c/Gedung_Sate_Oktober_2024_-_Rahmatdenas.jpg/960px-Gedung_Sate_Oktober_2024_-_Rahmatdenas.jpg',
  ),
  // File:Bandung,_Museum_Geologi.jpg
  'trail-taman-cilaki': commons(
    'b/b3/Bandung%2C_Museum_Geologi.jpg/960px-Bandung%2C_Museum_Geologi.jpg',
  ),
  // File:Gedung_Indonesia_Menggugat.jpg
  'trail-indonesia-menggugat': commons(
    'e/e2/Gedung_Indonesia_Menggugat.jpg/960px-Gedung_Indonesia_Menggugat.jpg',
  ),
  // File:Masjid_Raya_Bandung_dan_Alun-alun_Bandung_(potrait).jpg
  'trail-alun-alun-religi': commons(
    '9/9d/Masjid_Raya_Bandung_dan_Alun-alun_Bandung_%28potrait%29.jpg/960px-Masjid_Raya_Bandung_dan_Alun-alun_Bandung_%28potrait%29.jpg',
  ),
  // File:Masjid_Besar_Cipaganti_7.jpg
  'trail-cihampelas': commons(
    '8/88/Masjid_Besar_Cipaganti_7.jpg/960px-Masjid_Besar_Cipaganti_7.jpg',
  ),
  // File:Bosscha_001.JPG
  'trail-lembang-bosscha': commons(
    '7/7f/Bosscha_001.JPG/960px-Bosscha_001.JPG',
  ),
  // File:Curug_Dago.jpg
  'trail-dago-cikapundung': commons(
    '1/12/Curug_Dago.jpg/960px-Curug_Dago.jpg',
  ),
  // File:Stasiun_Bandung_2020.jpg
  'trail-stasiun-andir': commons(
    '2/2f/Stasiun_Bandung_2020.jpg/960px-Stasiun_Bandung_2020.jpg',
  ),
  // File:GOR_&_Taman_Saparua_(EX-B.V.L.O.)_1.jpg
  'trail-taman-saparua': commons(
    '6/65/GOR_%26_Taman_Saparua_%28EX-B.V.L.O.%29_1.jpg/960px-GOR_%26_Taman_Saparua_%28EX-B.V.L.O.%29_1.jpg',
  ),
  // File:Batagor_Bandung.jpg
  'trail-lautze-kosambi': commons(
    'e/ee/Batagor_Bandung.jpg/960px-Batagor_Bandung.jpg',
  ),
  // File:COLLECTIE_TROPENMUSEUM_Villa_Isola_aan_de_Lembangweg_bij_Bandoeng_TMnr_60026636.jpg
  'trail-setiabudi-isola': commons(
    'a/a7/COLLECTIE_TROPENMUSEUM_Villa_Isola_aan_de_Lembangweg_bij_Bandoeng_TMnr_60026636.jpg/960px-COLLECTIE_TROPENMUSEUM_Villa_Isola_aan_de_Lembangweg_bij_Bandoeng_TMnr_60026636.jpg',
  ),
  // File:FWBabakanSiliwangi.jpg
  'trail-baksil-cikapundung': commons(
    'f/f8/FWBabakanSiliwangi.jpg/960px-FWBabakanSiliwangi.jpg',
  ),
  // File:Monumen_Perjuangan_Rakyat_Jawa_Barat_01.jpg
  'trail-pusdai-cihaurgeulis': commons(
    '4/43/Monumen_Perjuangan_Rakyat_Jawa_Barat_01.jpg/960px-Monumen_Perjuangan_Rakyat_Jawa_Barat_01.jpg',
  ),
  // File:Stasiun_Kiaracondong_Utara.jpg
  'trail-kiaracondong': commons(
    'f/f8/Stasiun_Kiaracondong_Utara.jpg/960px-Stasiun_Kiaracondong_Utara.jpg',
  ),
};

// Photos for the welcome slides (1280px wide, so they stay sharp full-screen). All Bandung.
// File:Braga_Street,_Bandung.jpg · File:Gedung_Sate_Oktober_2024_-_Rahmatdenas.jpg
// File:Masjid_Raya_Bandung_dan_Alun-alun_Bandung_(potrait).jpg
export const WELCOME_IMAGES = [
  commons('7/7b/Braga_Street%2C_Bandung.jpg/1280px-Braga_Street%2C_Bandung.jpg'),
  commons('4/4c/Gedung_Sate_Oktober_2024_-_Rahmatdenas.jpg/1280px-Gedung_Sate_Oktober_2024_-_Rahmatdenas.jpg'),
  commons(
    '9/9d/Masjid_Raya_Bandung_dan_Alun-alun_Bandung_%28potrait%29.jpg/1280px-Masjid_Raya_Bandung_dan_Alun-alun_Bandung_%28potrait%29.jpg',
  ),
];


// English title & description per trail (Indonesian comes from the backend).
export const TRAIL_TRANSLATIONS_EN: Record<string, { title: string; description: string }> = {
  'trail-braga-heritage': {
    title: 'Colonial & Art Deco Heritage: Braga - Asia Afrika',
    description: 'Explore the stately Art Deco architecture of the Dutch colonial era along Jalan Braga to Bandung Kilometer Zero.',
  },
  'trail-cihapit-kuliner': {
    title: 'Legendary Flavours & Heritage Market of Cihapit',
    description: "Soak up the morning bustle of Bandung's oldest market, where traditional spices meet a new generation of cooks.",
  },
  'trail-perjuangan-bla': {
    title: 'Bandung Sea of Fire Trail & City Hall',
    description: 'Remember the heroic burning of South Bandung in March 1946, then cool off under the ancient trees of City Hall park.',
  },
  'trail-arsitektur-ganeca': {
    title: 'Science & Tropical Architecture: ITB - Sabuga',
    description: "Walk past Maclaine Pont's grand ITB West Hall, the pine-lined Jalan Ganeca, and down to the green Sabuga valley.",
  },
  'trail-dago-tahura': {
    title: 'Green Forest Trail & Historic Caves of Dago Pakar',
    description: 'A fitness walk under the pine canopy of Tahura Djuanda, through the Dutch and Japanese caves.',
  },
  'trail-pecinan-cibadak': {
    title: 'Nostalgic Old Chinatown & Cibadak Night Walk',
    description: "Explore Bandung's earliest Chinese settlement, centuries-old shrines, heritage roasteries, and evening food stalls.",
  },
  'trail-gasibu-gedungsate': {
    title: "Gedung Sate & Gasibu Square Stroll",
    description: "An easy loop around West Java's icon: Gasibu Square, Gedung Sate with its six satay skewers, the Post Museum, then breakfast bread in Gempol.",
  },
  'trail-taman-cilaki': {
    title: "Geology Museum & the Themed Parks of Cilaki",
    description: "From fossils and rocks at the Geology Museum, through the shady parks along Jalan Cilaki, ending with a warm bowl of cuanki.",
  },
  'trail-indonesia-menggugat': {
    title: "In the Footsteps of 'Indonesia Accuses'",
    description: "Walk into the courtroom where Sukarno read his legendary defence speech, with the city history museum and a park in the heart of Bandung.",
  },
  'trail-alun-alun-religi': {
    title: "Town Square, Grand Mosque & the Mayor's Pendopo",
    description: "Old Bandung's centre: the grand mosque with twin minarets, the mayor's pendopo and the bustle of Pasar Baru.",
  },
  'trail-cihampelas': {
    title: "Jeans, Snacks & the Cihampelas Skywalk",
    description: "From the art deco Cipaganti mosque to the legendary jeans street, along the Teras Cihampelas skywalk and ending at Taman Film.",
  },
  'trail-lembang-bosscha': {
    title: "Misty Lembang Morning & Bosscha Observatory",
    description: "A cool walk in the Lembang highlands: the small-town square, the Floating Market lake, the Bosscha telescope dome and Farmhouse.",
  },
  'trail-dago-cikapundung': {
    title: "Cikapundung Valley: Cultural Park to Dago Falls",
    description: "From Dago's colonial tea house down into the Cikapundung valley to a waterfall with Thai royal inscriptions.",
  },
  'trail-stasiun-andir': {
    title: "Rails & Old Trade: Andir to Bandung Station",
    description: "Walk the neighbourhood the railway built: the old Andir market, the 1884 station and the Priangan Resident's mansion.",
  },
  'trail-taman-saparua': {
    title: "City Greens: Traffic Park to Saparua",
    description: "A chain of shady city parks: the traffic-education park, the music park, a historic sports ground and Scout Park.",
  },
  'trail-lautze-kosambi': {
    title: "Flavours Meet: Lautze, Veteran & Kosambi",
    description: "A Chinese-style mosque, the legendary batagor of Jalan Veteran and the snack-filled bustle of Pasar Kosambi.",
  },
  'trail-setiabudi-isola': {
    title: "Hilltop Art Deco: Villa Isola & Bumi Sangkuriang",
    description: "Explore cool north Bandung, from Wolff Schoemaker's Villa Isola to the gardens of Bumi Sangkuriang.",
  },
  'trail-baksil-cikapundung': {
    title: "City Forest & the Banks of the Cikapundung",
    description: "A green route through the city: the riverside amphitheatre, Babakan Siliwangi city forest, Sabuga and Bandung Zoo.",
  },
  'trail-pusdai-cihaurgeulis': {
    title: "Struggle Monument, Pusdai & Cihaurgeulis Food",
    description: "From the West Java People's Struggle Monument and Pusdai mosque to the Cihaurgeulis night food hub and Supratman Field.",
  },
  'trail-kiaracondong': {
    title: "Kiaracondong Station & Kiara Artha Park",
    description: "From the busy station and market in the east of the city to a park on former industrial land with a dancing fountain.",
  },
};
