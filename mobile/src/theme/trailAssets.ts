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

  // Jakarta
  // File:Kapal_Pinisi_Sunda_Kelapa.jpg
  'trail-jkt-kotatua-sundakelapa': commons('a/a3/Kapal_Pinisi_Sunda_Kelapa.jpg/960px-Kapal_Pinisi_Sunda_Kelapa.jpg'),
  // File:Chinese_temple,_Petak_Sembilan_Market,_Glodok,_West_Jakarta,_Indonesia_(16_02_07)(140145359).jpg
  'trail-jkt-glodok-pecinan': commons(
    'f/f9/Chinese_temple%2C_Petak_Sembilan_Market%2C_Glodok%2C_West_Jakarta%2C_Indonesia_%2816_02_07%29%28140145359%29.jpg/960px-Chinese_temple%2C_Petak_Sembilan_Market%2C_Glodok%2C_West_Jakarta%2C_Indonesia_%2816_02_07%29%28140145359%29.jpg',
  ),
  // File:Gedung_Kesenian_Jakarta,_2018.jpg
  'trail-jkt-lapangan-banteng': commons(
    'c/c9/Gedung_Kesenian_Jakarta%2C_2018.jpg/960px-Gedung_Kesenian_Jakarta%2C_2018.jpg',
  ),
  // File:Proclamation_Monument_Jakarta.JPG
  'trail-jkt-menteng-cikini': commons('7/74/Proclamation_Monument_Jakarta.JPG/960px-Proclamation_Monument_Jakarta.JPG'),
  // File:Rumah_Betawi_Pinggir_di_Setu_Babakan.jpg
  'trail-jkt-setu-babakan': commons(
    'e/ed/Rumah_Betawi_Pinggir_di_Setu_Babakan.jpg/960px-Rumah_Betawi_Pinggir_di_Setu_Babakan.jpg',
  ),
};

// Portrait photos for the welcome slides (1280px wide, so they stay sharp full-screen).
// File:Braga_Street,_Bandung.jpg · File:Batavia_City_Hall_(Jakarta_History_Museum)_Fatahillah_Square_(2025)_-_img_11.jpg
// File:Pinisi_at_Sunda_Kelapa.jpg
export const WELCOME_IMAGES = [
  commons('7/7b/Braga_Street%2C_Bandung.jpg/1280px-Braga_Street%2C_Bandung.jpg'),
  commons(
    '6/67/Batavia_City_Hall_%28Jakarta_History_Museum%29_Fatahillah_Square_%282025%29_-_img_11.jpg/1280px-Batavia_City_Hall_%28Jakarta_History_Museum%29_Fatahillah_Square_%282025%29_-_img_11.jpg',
  ),
  commons('a/a5/Pinisi_at_Sunda_Kelapa.jpg/1280px-Pinisi_at_Sunda_Kelapa.jpg'),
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
  'trail-jkt-kotatua-sundakelapa': {
    title: 'Old Batavia Heritage & Sunda Kelapa Port',
    description: 'Walk through Old Batavia from Fatahillah Square, the 17th-century drawbridge, to traditional Pinisi schooners.',
  },
  'trail-jkt-glodok-pecinan': {
    title: 'Cultural Gems & Legendary Eats of Glodok Chinatown',
    description: "Stroll through Gang Gloria alleyways, Pantjoran Tea House, and Jakarta's oldest temple Kim Tek Ie (1650).",
  },
  'trail-jkt-lapangan-banteng': {
    title: 'Classical Architecture: Lapangan Banteng - Jakarta Art Building',
    description: 'Admire Weltevreden landmarks: West Irian Liberation Monument, Neo-Gothic Cathedral, and Istiqlal Grand Mosque.',
  },
  'trail-jkt-menteng-cikini': {
    title: 'Proclamation Trail & Heritage Charm of Menteng - Cikini',
    description: 'Trace Indonesian independence roots, garden-city streets of Menteng, and Raden Saleh arts center in Cikini.',
  },
  'trail-jkt-setu-babakan': {
    title: 'Harmony & Cultural Wisdom of Betawi Setu Babakan',
    description: 'Enjoy a tranquil freshwater lake, traditional Betawi stilt houses, Gambang Kromong melodies, and authentic Kerak Telor.',
  },
};
