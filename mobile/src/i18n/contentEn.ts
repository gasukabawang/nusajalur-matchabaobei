// English versions of the trail content the backend serves in Indonesian
// (seeded in backend/scripts/seed.py). Keyed by backend id; place names stay as-is.

export const CURATORS_EN: Record<string, { bio: string }> = {
  'cur-ridwan-heritage': { bio: 'Local historian and heritage conservation activist with the Bandung Heritage Society.' },
  'cur-annisa-fitness': { bio: 'Walking fitness instructor and founder of the Bandung Walking Club.' },
  'cur-abah-kuliner': { bio: "Curator of traditional Sundanese food and fan of the City of Flowers' legendary snacks." },
};

type StopEn = { description: string; promo: string; story: string; voucher: string };

export const WAYPOINTS_EN: Record<string, StopEn> = {
  'wp-braga-01': {
    description: 'Historic former Societeit Concordia, venue of the 1955 Asian–African Conference.',
    promo: '10% off old-time Dutch pastries',
    story:
      'In April 1955, leaders from 29 Asian and African nations met in this grand hall and declared the Ten Principles of Bandung. Its blend of neo-classical and art deco was designed by Van Galen Last and C.P. Wolff Schoemaker.',
    voucher: '10% off assorted cookies and authentic colonial-era ice cream.',
  },
  'wp-braga-02': {
    description: 'The historic marker on Jalan Asia Afrika where Bandung was founded.',
    promo: '15% off the legendary Es Kopi Awan',
    story:
      "On 25 May 1810, Governor-General H.W. Daendels drove his staff into this ground and said: 'Zorg, dat als ik terug kom hier een stad is gebouwd' (See to it that a city is built here by the time I return). Modern Bandung began right here.",
    voucher: '15% off all iced espresso drinks made with West Javan coffee.',
  },
  'wp-braga-03': {
    description: "Bandung's first department store and the fashion hub of the 'Paris of Java'.",
    promo: 'One free scoop of handmade ice cream',
    story:
      'De Vries opened in 1879 as the first department store serving the Dutch tea plantations of Priangan. Its Indische Empire style made it a lasting icon of the Braga corridor.',
    voucher: 'One free scoop of vanilla bourbon artisanal ice cream with a minimum spend of Rp 50,000.',
  },
  'wp-braga-04': {
    description: "A meeting place for Braga's sidewalk painters and legendary artists.",
    promo: 'Rp 5,000 off traditional cendol',
    story:
      'Street painters have lined North Braga since the 1960s, carrying on the modern art tradition pioneered by ITB and Bandung’s independent studios.',
    voucher: 'Rp 5,000 off a large cendol with natural palm sugar.',
  },
  'wp-cihapit-01': {
    description: "Entrance to Bandung's oldest wet market, open since before independence.",
    promo: '15% off a srikaya toast breakfast',
    story:
      'Cihapit began as a neighbourhood market for Dutch colonial officials’ housing around Riouwstraat. It is known for being the cleanest market in Bandung, with the best kitchen produce.',
    voucher: '15% off steamed or toasted bread with srikaya butter and hot teh tarik.',
  },
  'wp-cihapit-02': {
    description: 'A legendary eatery since 1947 that lived through the struggle for independence.',
    promo: 'Free extra fresh lalapan and sambal',
    story:
      "Ibu Eha opened this warung right after the Dutch military aggression. President Sukarno's family became regulars whenever they visited Bandung, for her mushroom pepes and freshly ground shrimp-paste sambal.",
    voucher: 'One free tofu or mushroom pepes with every full rice set at Warung Bu Eha.',
  },
  'wp-cihapit-03': {
    description: 'A row of traditional surabi carts baked over clay stoves.',
    promo: 'Buy 2 plain surabi kinca, get 1 free',
    story:
      'Bandung surabi is made from rice flour and pure coconut milk, baked over wood charcoal for a fragrant, crisp crust, and served with kinca (liquid coconut sugar).',
    voucher: 'Buy 2 oncom or egg surabi and get 1 sweet surabi kinca free.',
  },
  'wp-bla-01': {
    description: 'A 45-metre flame monument symbolising the resistance of the people of Priangan.',
    promo: '20% off warm bandrek hanjuang',
    story:
      'On 24 March 1946, around 200,000 residents burned their own homes within seven hours so Allied and NICA troops could not use Bandung as a military base.',
    voucher: '20% off red-ginger bandrek and young-coconut bajigur.',
  },
  'wp-bla-02': {
    description: 'The watchtower and cell no. 5 where Sukarno was held in 1929.',
    promo: 'Rp 5,000 off traditional srikaya toast',
    story:
      "In a tiny 2.5 × 1.5 m cell at Banceuy Prison, the young Sukarno wrote his famous defence speech 'Indonesia Accuses', using a latrine can as his desk. It shook the colonial court.",
    voucher: 'Rp 5,000 off the iconic coffee with milk and homemade srikaya toast.',
  },
  'wp-bla-03': {
    description: "A leafy city park with reliefs of Bandung's mayors through the years.",
    promo: 'Rp 3,000 off natural fruit juice',
    story:
      "City Hall was once Andries de Wilde's coffee warehouse (1819) before Gemeente Bandoeng took it over in 1927. The park is shaded by rain trees more than a century old.",
    voucher: 'Rp 3,000 off fresh fruit juice with no artificial sweeteners.',
  },
  'wp-ganeca-01': {
    description: "Henri Maclaine Pont's 1920 masterpiece with giant teak-wood arches.",
    promo: '10% off Ganesha kopi tubruk and merchandise',
    story:
      'The West Hall of the Technische Hoogeschool te Bandoeng (now ITB) is a high point of modern tropical architecture. Pont combined laminated timber arches with no central pillars and a vernacular Nusantara roof.',
    voucher: '10% off literature books, notebooks, and Gunung Puntang arabica coffee.',
  },
  'wp-ganeca-02': {
    description: 'Green space by town planner Thomas Karsten at the end of Jalan Ganeca.',
    promo: '15% off a double scoop of artisanal gelato',
    story:
      "Ganesha Park was designed as an 'openbaar park' linking the ITB campus with the leafy Dago neighbourhood. The Ganesha elephant statue at its centre stands for wisdom and knowledge.",
    voucher: '15% off local matcha and Ciwidey dark chocolate gelato.',
  },
  'wp-ganeca-03': {
    description: "An elevated boardwalk above the canopy of Babakan Siliwangi's city forest.",
    promo: 'Free upsize on cold brew coffee',
    story:
      'Babakan Siliwangi is one of the oldest city forests in Southeast Asia recognised by the UN. Its 2 km forest walk lets you breathe cool pine air 4 metres above the ground.',
    voucher: 'Free upgrade to a large cup of lemon cold brew coffee.',
  },
  'wp-dago-01': {
    description: 'Gateway to a 527-hectare conservation area along the Cikapundung river.',
    promo: '10% off genuine West Javan odeng honey',
    story:
      'Tahura Djuanda began as the Pulosari protected forest in 1912. It holds 2,500 trees from 40 plant families and is the main green lung of north Bandung.',
    voucher: '10% off raw wild honey from the slopes of Mount Tangkuban Parahu.',
  },
  'wp-dago-02': {
    description: 'A military bunker complex built by the Japanese occupation army in 1942.',
    promo: 'Free cheese banana fritters with every 2 pots of tea',
    story:
      'The Japanese Cave has four entrances and two lookout shafts facing the valley. It was dug by forced romusha labour to protect supplies and serve as a guerrilla stronghold.',
    voucher: 'A free portion of crispy cheese banana fritters when you order 2 pots of jasmine tea with rock sugar.',
  },
  'wp-dago-03': {
    description: 'A colonial tunnel built in 1906 for a power turbine and military radio.',
    promo: '15% off nasi kastrol liwet and ginger coffee',
    story:
      'The Dutch Cave was built to divert the Cikapundung river and power the Bengkok hydro plant, the oldest in Bandung. Before World War II, the Dutch added 15 passages for a secret military radio station.',
    voucher: '15% off nasi kastrol liwet and wedang jahe in a wooden hut overlooking the valley.',
  },
  'wp-pecinan-01': {
    description: "Bandung's oldest Chinese temple, built in 1885 on Jalan Kelenteng.",
    promo: '10% off traditional mung bean pia',
    story:
      'Satya Budhi is decorated with carved teak dragons and the red roof tiles of southern China. It hosts Lunar New Year and Cap Go Meh festivals that blend with local Sundanese life.',
    voucher: '10% off a box of crisp mung bean pia made from a family recipe since 1938.',
  },
  'wp-pecinan-02': {
    description: 'A legendary coffee roastery still using wood-fired German machines.',
    promo: 'Rp 5,000 cashback on packaged coffee',
    story:
      'Founded by Tan Houw Sian in 1930, Kopi Aroma ages its beans for 5 years (arabica) and 8 years (robusta) before roasting, which naturally lowers their acidity.',
    voucher: 'Rp 5,000 off a 250 g pack of ground robusta or arabica coffee.',
  },
  'wp-pecinan-03': {
    description: 'A legendary night-food street where Chinese and Indonesian flavours meet.',
    promo: 'Free mini ronde topping in every bowl',
    story:
      "Cibadak has been a trading artery of Bandung since the railway station opened in 1884. At dusk the street turns into a lively night-food paradise.",
    voucher: 'A warm bowl of ginger ronde in palm-sugar syrup with free extra chewy mini ronde.',
  },
  'wp-sate-01': {
    description: "The open square in front of Gedung Sate where locals exercise every morning.",
    promo: "Free hot tea with a bowl of chicken porridge",
    story:
      "Gasibu is Gedung Sate's front lawn, open to everyone. Every Sunday morning it fills with joggers, group workouts and a pop-up street market. From here you can see the straight axis that links Gedung Sate with Mount Tangkuban Parahu to the north.",
    voucher: "A free glass of hot sweet tea with every full bowl of chicken porridge.",
  },
  'wp-sate-02': {
    description: "The West Java Governor's Office, begun in 1920 and Bandung's architectural icon.",
    promo: "10% off Gedung Sate miniature souvenirs",
    story:
      "The first stone of Gedung Sate was laid in July 1920 to a design by architect J. Gerber. The spire is topped by a skewer with six balls, said to stand for the six million guilders it cost to build. The building blends European design with the tiered roofs of the archipelago.",
    voucher: "10% off miniatures, key rings and postcards featuring Gedung Sate.",
  },
  'wp-sate-03': {
    description: "A museum of stamps and postal history in the south wing of the Gedung Sate complex.",
    promo: "Buy 3 postcards, get 1 free",
    story:
      "It began as the PTT Museum in 1931. The collection includes stamps from around the world, old letter scales, iron post boxes and even a postman's bicycle, showing how news travelled before phones and the internet.",
    voucher: "Buy 3 vintage Bandung postcards and pick 1 more for free.",
  },
  'wp-sate-04': {
    description: "A legendary home bakery in the Gempol lanes, busy at breakfast time.",
    promo: "Rp 3,000 off a warm fresh milk",
    story:
      "Gempol is a quiet urban kampung behind Gedung Sate. Its bakery serves toast with srikaya, cheese or chocolate grilled over charcoal, with a glass of warm fresh milk. Locals stop here for breakfast before work.",
    voucher: "Rp 3,000 off a glass of fresh milk, warm or cold.",
  },
  'wp-cilaki-01': {
    description: "A museum of fossils and rocks on Jalan Diponegoro, open since 1929.",
    promo: "15% off natural stone key rings",
    story:
      "The Geology Museum opened in May 1929, in time for the Fourth Pacific Science Congress in Bandung. Inside are a Tyrannosaurus rex replica, ancient elephant fossils, early Javan human skulls and meteorites. It also explains why Bandung was once a prehistoric lake.",
    voucher: "15% off key rings and bracelets made from West Javan stones.",
  },
  'wp-cilaki-02': {
    description: "A garden of labelled flowers and plants along Jalan Cilaki.",
    promo: "A free small pot with every plant",
    story:
      "Once known as Taman Pustaka Bunga, this park was designed as a library of plants. Every flower and tree has a name board, so walkers can learn to recognise plants while resting in the shade.",
    voucher: "A free small clay pot with every ornamental plant you buy.",
  },
  'wp-cilaki-03': {
    description: "A shady city park with big old trees and walking paths.",
    promo: "Rp 2,000 off young coconut ice",
    story:
      "Taman Cibeunying is part of a green belt laid out in colonial times for the residential area east of Gedung Sate. Today people use it for morning runs, playing with their kids or simply sitting under the trees.",
    voucher: "Rp 2,000 off a glass of young coconut ice with palm sugar.",
  },
  'wp-cilaki-04': {
    description: "A legendary cuanki shop on Jalan Serayu that always has a queue.",
    promo: "Free extra fried wonton",
    story:
      "Cuanki is Bandung's meatball soup with tofu, siomay and fried wonton in a clear broth. Vendors once carried it on shoulder poles, tapping a bowl to announce themselves. This shop on Jalan Serayu is one of the best known in town.",
    voucher: "2 extra fried wontons free with every bowl of cuanki.",
  },
  'wp-gim-01': {
    description: "The city history museum in a colonial-era school building on Jalan Aceh.",
    promo: "10% off kopi tubruk and fried banana",
    story:
      "The Bandung City Museum occupies a school building from the colonial era. Its rooms trace Bandung's journey from a prehistoric lake to a plantation town and today's creative city, with old maps and photos.",
    voucher: "10% off a kopi tubruk and fried banana set.",
  },
  'wp-gim-02': {
    description: "The former colonial court (Landraad) where Sukarno was tried in 1930.",
    promo: "20% off second-hand history books",
    story:
      "In this courtroom in December 1930, Sukarno read his defence speech 'Indonesia Accuses'. It condemned Dutch colonial rule and spread as far as Europe. Today the building is a public space for talks, exhibitions and performances.",
    voucher: "20% off second-hand history books and biographies of national figures.",
  },
  'wp-gim-03': {
    description: "A small park with colourful lights on a corner of Jalan Merdeka.",
    promo: "Buy 2 portions of cilok, get 1 free",
    story:
      "Taman Vanda is a favourite stop in the busy city centre. Its fountain and colourful lights draw crowds at night, while office workers rest on its benches during the day.",
    voucher: "Buy 2 portions of cilok with peanut sauce, get 1 cilok soup free.",
  },
  'wp-alun-01': {
    description: "The city's grand mosque with two 81-metre minarets beside the town square.",
    promo: "Free crackers with every lotek",
    story:
      "The mosque has stood since the early 19th century and has been rebuilt many times. Its current form, with twin 81-metre minarets, was completed in 2003. Visitors can ride to the top of a minaret for a view over Bandung, then relax on the green town square in front.",
    voucher: "Free crackers and plain tea with every plate of lotek or karedok.",
  },
  'wp-alun-02': {
    description: "The Mayor of Bandung's official residence on the south side of the square.",
    promo: "10% off Garut dodol gifts",
    story:
      "The Pendopo was built when the regency government moved to the banks of the Cikapundung River in the early 19th century. Its layout follows the traditional Sundanese town plan: the pendopo to the south, the mosque to the west and the square in the middle as shared space.",
    voucher: "10% off dodol, wajit and borondong sweets from Priangan.",
  },
  'wp-alun-03': {
    description: "A hub for textiles and snacks since the late 19th century.",
    promo: "15% off Priangan batik cloth",
    story:
      "Pasar Baru grew with the arrival of the railway in 1884, as Chinese, Arab and local traders moved in. Today its multi-storey building is famous for fabric, modest fashion and souvenirs, ringed by street food stalls.",
    voucher: "15% off Priangan batik cloth sold by the metre.",
  },
  'wp-chp-01': {
    description: "A 1933 mosque by Wolff Schoemaker blending Javanese and European styles.",
    promo: "Buy 5 kue balok, get 1 free",
    story:
      "Cipaganti Mosque was designed by C.P. Wolff Schoemaker, who also designed Villa Isola. Its tiered roof is typical of Javanese mosques, while the woodwork and windows are European. It is one of the oldest mosques in north Bandung.",
    voucher: "Buy 5 molten chocolate kue balok, get 1 original free.",
  },
  'wp-chp-02': {
    description: "An open-air shopping centre among big trees on Jalan Cihampelas.",
    promo: "15% off Bandung-made jeans",
    story:
      "Since the 1980s Jalan Cihampelas has been known as 'jeans street', its shops decorated with giant superhero statues. Cihampelas Walk added an open-air mall that kept the old trees, now a favourite hangout for young people.",
    voucher: "15% off jeans made by local Bandung tailors.",
  },
  'wp-chp-03': {
    description: "An elevated walkway above Jalan Cihampelas lined with snack stalls.",
    promo: "Free cracker topping on your seblak",
    story:
      "Teras Cihampelas opened in 2017 as Indonesia's first skywalk, built to give street vendors a home so the pavements below stay clear. From above, walkers can snack while watching the Cihampelas traffic.",
    voucher: "Free extra crackers and macaroni with every portion of seblak.",
  },
  'wp-chp-04': {
    description: "A park under the Pasupati flyover with a giant screen.",
    promo: "Rp 3,000 off grilled corn",
    story:
      "The empty space under the Pasupati flyover was turned into a park with stepped seating and a big screen. On some evenings people gather for free film screenings, making it an open-air cinema in the middle of the city.",
    voucher: "Rp 3,000 off grilled corn, sweet-spicy or cheese.",
  },
  'wp-lbg-01': {
    description: "The heart of small-town Lembang, ringed by a morning market.",
    promo: "A free mini yoghurt with every milk",
    story:
      "Lembang grew into a hill resort and vegetable-growing town in colonial times thanks to its cool air. Every morning the square fills with farmers bringing vegetables, milk and fresh flowers from the slopes of Tangkuban Parahu.",
    voucher: "A free mini bottle of yoghurt with every warm fresh milk.",
  },
  'wp-lbg-02': {
    description: "A lake with snack-selling boats among the hills.",
    promo: "Buy 3 bandros, get 1 free",
    story:
      "Inspired by floating markets, vendors here sell from boats moored on the lake. Visitors buy Indonesian snacks with wooden coins while enjoying the mountain air and flower gardens around it.",
    voucher: "Buy 3 coconut bandros, get 1 palm-sugar bandros free.",
  },
  'wp-lbg-03': {
    description: "Indonesia's oldest observatory, built between 1923 and 1928.",
    promo: "10% off star maps and posters",
    story:
      "The observatory was founded by the Dutch East Indies Astronomical Society with funds from Karel Albert Rudolf Bosscha, owner of the Malabar tea estate. Its white dome houses a Zeiss double refractor still used to study stars today.",
    voucher: "10% off rotating star maps, solar system posters and children's astronomy books.",
  },
  'wp-lbg-04': {
    description: "A European-style farm park with hobbit houses and sheep.",
    promo: "15% off local Lembang cheese",
    story:
      "Farmhouse recreates a European village in the Lembang highlands, with gardens, sheep pens and tiny houses. Fresh milk from nearby Lembang dairies is its signature treat.",
    voucher: "15% off cheese and butter made by Lembang dairy farmers.",
  },
  'wp-cdago-01': {
    description: "A former colonial tea house that is now a performing arts centre.",
    promo: "Free refill of tea",
    story:
      "Once the Dago Thee Huis, where Europeans sipped tea looking down over Bandung. It is now the West Java Cultural Park, with an open-air stage for Sundanese dance, music and theatre.",
    voucher: "One free refill of jasmine tea with every order.",
  },
  'wp-cdago-02': {
    description: "The last stop of the Dago minibus line and the gateway to the Cikapundung valley.",
    promo: "Buy 4 fritters, get 1 free",
    story:
      "Terminal Dago is the last stop of the legendary Dago–Kalapa minibus. From here a footpath drops into the Cikapundung valley, whose river flows from Mount Bukit Tunggul to the city centre.",
    voucher: "Buy 4 fritters (bala-bala, gehu, banana), get 1 of your choice free.",
  },
  'wp-cdago-03': {
    description: "A waterfall on the Cikapundung River with inscriptions left by Thai kings.",
    promo: "15% off Bukit Tunggul arabica",
    story:
      "Near the falls are two stones inscribed by King Chulalongkorn (Rama V) during his 1896 visit and King Prajadhipok (Rama VII) in 1929. Both Siamese kings were struck by the beauty of the Cikapundung valley, then still dense forest.",
    voucher: "15% off brewed coffee or beans of Mount Bukit Tunggul arabica.",
  },
  'wp-sta-01': {
    description: "An old market west of the station known for cloth and groceries.",
    promo: "10% off Sundanese spice kits",
    story:
      "Pasar Andir grew along the routes carrying goods from the station and Husein Sastranegara Airport. Its lanes are packed with sellers of cloth, spices and baking supplies who serve traders from across the city.",
    voucher: "10% off ready-to-cook Sundanese spice kits.",
  },
  'wp-sta-02': {
    description: "The station opened in 1884 with the Batavia–Bandung railway.",
    promo: "Rp 5,000 off coffee and toast",
    story:
      "The railway's arrival in 1884 turned Bandung from a small town into Priangan's trading hub. Tea, coffee and quinine from the plantations were shipped through here. The south building is art deco, with stained glass showing plantation scenes.",
    voucher: "Rp 5,000 off a white coffee and toast set.",
  },
  'wp-sta-03': {
    description: "The former Priangan Resident's house (1864–1867), now the West Java Governor's residence.",
    promo: "Free avocado topping on es campur",
    story:
      "Gedung Pakuan was built when the capital of the Priangan Residency moved from Cianjur to Bandung. The Indische Empire-style mansion faces north toward Mount Tangkuban Parahu and is now the West Java Governor's residence.",
    voucher: "Free avocado topping with every bowl of es campur.",
  },
  'wp-spr-01': {
    description: "A traffic-education park for children, open since 1958.",
    promo: "10% off ice cream cones",
    story:
      "The park was built so children could learn road signs and rules through play. It is named after Ade Irma Suryani, daughter of General A.H. Nasution. Inside are a mini train, an old locomotive and little streets with working traffic lights.",
    voucher: "10% off ice cream cones in local flavours such as avocado and coconut.",
  },
  'wp-spr-02': {
    description: "A music-themed park with a small stage and instrument-shaped decorations.",
    promo: "Free upsize on iced white coffee",
    story:
      "Taman Musik is where the city's music communities rehearse and play free shows. Its benches and decorations are shaped like instruments, and at weekends you often hear acoustic guitar or Sundanese kacapi.",
    voucher: "Free upgrade to large on a palm-sugar iced white coffee.",
  },
  'wp-spr-03': {
    description: "A colonial-era sports complex and a legendary stage for underground music.",
    promo: "15% off local band T-shirts",
    story:
      "GOR Saparua stands on the former B.V.L.O. sports complex from colonial times. In the 1990s it was the legendary stage of Bandung's underground music scene, where local punk, metal and indie bands grew up. Today its park is busy with joggers and skateboarders.",
    voucher: "15% off band T-shirts and merch from Bandung music communities.",
  },
  'wp-spr-04': {
    description: "A scouting-themed park with a playground and a running track.",
    promo: "Free extra spicy seasoning on cimol",
    story:
      "Taman Pramuka celebrates the scouting spirit, with the coconut-shoot emblem and a children's playground. Set among homes, it is a favourite family meeting point in the late afternoon.",
    voucher: "Free extra chilli and cheese seasoning on every portion of cimol.",
  },
  'wp-ksb-01': {
    description: "A Chinese-style mosque on Jalan Lembong, founded in 1997.",
    promo: "10% off mooncakes and bakpia",
    story:
      "Lautze 2 Mosque is run by the Haji Karim Oei Foundation and serves as a place for Chinese-Indonesian Muslims to learn about Islam. Its red walls, lanterns and temple-style doors make it easy to spot, a symbol of cultural blending in Bandung.",
    voucher: "10% off mooncakes and mung-bean bakpia.",
  },
  'wp-ksb-02': {
    description: "The legendary batagor of Jalan Veteran, a must for visitors.",
    promo: "Free iced tea with every portion",
    story:
      "Batagor, short for fried tofu meatballs, was born from Chinese and Sundanese cooking meeting in Bandung. This shop on Jalan Veteran is famous for crisp batagor with thick peanut sauce, often taken home as a gift.",
    voucher: "A free iced sweet tea with every portion of siomay or batagor.",
  },
  'wp-ksb-03': {
    description: "A traditional market on Jalan Ahmad Yani lined with market snacks.",
    promo: "Buy 2 colenak, get 1 free",
    story:
      "Pasar Kosambi has long been where east Bandung shops. Its ground floor is lined with market sweets such as putu mayang, colenak and grilled sticky rice, while small coffee bars upstairs have become a hangout for young people.",
    voucher: "Buy 2 portions of colenak (grilled cassava with palm syrup), get 1 free.",
  },
  'wp-isola-01': {
    description: "A 1933 art deco villa, now the rectorate of UPI university.",
    promo: "10% off coffee and croissant",
    story:
      "Villa Isola was built in 1933 for Dominique Willem Berretty, founder of the Aneta news agency, to a design by C.P. Wolff Schoemaker. The symmetrical, curving building follows the hillside, aligned with Mount Tangkuban Parahu to the north and the city to the south.",
    voucher: "10% off a kopi tubruk and butter croissant set.",
  },
  'wp-isola-02': {
    description: "A museum of Indonesian education history on the UPI campus.",
    promo: "15% off locally made notebooks",
    story:
      "The museum traces education in the archipelago, from pesantren and colonial village schools to modern classrooms. There are slate boards, old textbooks and the story of education pioneers such as Bandung's Dewi Sartika.",
    voucher: "15% off notebooks and stationery by local designers.",
  },
  'wp-isola-03': {
    description: "A colonial-style villa and garden complex in Ciumbuleuit.",
    promo: "Free boiled sweet potato with every bajigur",
    story:
      "Bumi Sangkuriang is a villa estate with wide gardens in the Ciumbuleuit hills. It is named after the legend of Sangkuriang, the Sundanese tale of how Mount Tangkuban Parahu and Bandung's ancient lake came to be.",
    voucher: "A free plate of boiled sweet potato with every bajigur or bandrek.",
  },
  'wp-baksil-01': {
    description: "A riverside park with an amphitheatre and walking paths.",
    promo: "10% off grilled banana with cheese",
    story:
      "Teras Cikapundung was built to make the river the city's front yard again rather than its back yard. It has stepped seating, wooden bridges and ponds where people learn to love the Cikapundung River that runs through Bandung.",
    voucher: "10% off grilled banana with cheese and chocolate.",
  },
  'wp-baksil-02': {
    description: "A city forest with a canopy walkway in the middle of Bandung.",
    promo: "A free ginger shot with every jamu",
    story:
      "Babakan Siliwangi is a city forest that residents protected from development plans. Its elevated forest walk winds between the trees, letting walkers feel the cool of the woods minutes from busy roads.",
    voucher: "A free warm red-ginger shot with every bottle of turmeric-tamarind jamu.",
  },
  'wp-baksil-03': {
    description: "Sasana Budaya Ganesha, ITB's convention hall in the Cikapundung valley.",
    promo: "Rp 3,000 off nasi kuning",
    story:
      "Sabuga hosts graduations, concerts and big exhibitions in Bandung. It sits in a green valley between the ITB campus and the Cikapundung River, surrounded by fields and trees where people exercise.",
    voucher: "Rp 3,000 off a full plate of nasi kuning.",
  },
  'wp-baksil-04': {
    description: "An old zoo on Jalan Tamansari dating from the colonial era.",
    promo: "10% off wooden animal toys",
    story:
      "Bandung Zoo was founded in colonial times by the city's animal society. Its old trees keep it shady, and many Bandung families have childhood memories of visiting.",
    voucher: "10% off wooden toys and puzzles of Indonesian animals.",
  },
  'wp-pusdai-01': {
    description: "A monument and diorama museum of West Java's independence struggle.",
    promo: "Buy 3 surabi, get 1 free",
    story:
      "The monument's shape is inspired by sharpened bamboo spears and a boat, ringed by reliefs telling the struggle from the kingdoms to independence. Below is a diorama museum, and the park around it is busy with morning exercise.",
    voucher: "Buy 3 oncom or egg surabi, get 1 surabi with palm syrup free.",
  },
  'wp-pusdai-02': {
    description: "The West Java Islamic Centre, built in modern Sundanese style.",
    promo: "10% off dates and honey",
    story:
      "Pusdai is the hub of Islamic life in West Java, with a large mosque, library and meeting halls. Its roofs and details borrow from Sundanese houses, and its wide grounds host fairs and Ramadan markets.",
    voucher: "10% off packaged dates and forest honey.",
  },
  'wp-pusdai-03': {
    description: "A market that turns into a food hub at night.",
    promo: "Free cheese topping on sweet martabak",
    story:
      "By day Pasar Cihaurgeulis serves local kitchen shopping. As night falls, rows of food tents appear selling satay, martabak, fried rice and snacks, making it one of east Bandung's most popular night food spots.",
    voucher: "Free cheese topping on every large sweet martabak.",
  },
  'wp-pusdai-04': {
    description: "An open field where locals exercise and gather.",
    promo: "Rp 2,000 off es doger",
    story:
      "The field takes its name from Jalan W.R. Supratman, after the composer of the national anthem Indonesia Raya. Mornings and afternoons it is busy with football, running and family cycling.",
    voucher: "Rp 2,000 off a glass of es doger with coconut and tapai.",
  },
  'wp-kcd-01': {
    description: "Bandung's second-busiest station, serving economy trains.",
    promo: "Free tea with nasi kuning",
    story:
      "Kiaracondong Station is the gateway for travellers from across Java arriving on economy trains. Its platforms are always busy in the morning with vendors, passengers and families waiting to meet them.",
    voucher: "A free hot sweet tea with every portion of nasi kuning.",
  },
  'wp-kcd-02': {
    description: "A large traditional market next to the station.",
    promo: "Buy 2 bags of chips, get 1 free",
    story:
      "Pasar Kiaracondong grew alongside the station next door, where farmers and traders from outside the city sell their produce. Its lanes are full of fresh vegetables, salted fish and spices at friendly prices.",
    voucher: "Buy 2 bags of cassava or tempeh chips, get 1 free.",
  },
  'wp-kcd-03': {
    description: "A city park on former industrial land with a dancing fountain.",
    promo: "10% off mozzarella corndogs",
    story:
      "Kiara Artha Park was built on former industrial land and is now green space for east Bandung. At night its fountain dances to music and light, a free show for families.",
    voucher: "10% off mozzarella corndogs with potato.",
  },
};
