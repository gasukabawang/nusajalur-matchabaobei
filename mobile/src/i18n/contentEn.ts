// English versions of the trail content the backend serves in Indonesian
// (seeded in backend/scripts/seed.py). Keyed by backend id; place names stay as-is.

export const CURATORS_EN: Record<string, { bio: string }> = {
  'cur-ridwan-heritage': { bio: 'Local historian and heritage conservation activist with the Bandung Heritage Society.' },
  'cur-annisa-fitness': { bio: 'Walking fitness instructor and founder of the Bandung Walking Club.' },
  'cur-abah-kuliner': { bio: "Curator of traditional Sundanese food and fan of the City of Flowers' legendary snacks." },
  'cur-bambang-jakarta': { bio: 'Researcher of Sunda Kelapa maritime history and the heritage of Jakarta Old Town.' },
  'cur-mpok-siti-betawi': { bio: 'Champion of Betawi arts and the authentic food of Jakarta’s old kampungs.' },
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
  'wp-jkt-kt-01': {
    description: 'The former Batavia city hall (Stadhuis van Batavia), completed in 1710.',
    promo: '15% off Batavia spiced coffee and poffertjes',
    story:
      'The Batavia City Hall was inaugurated by Governor-General Abraham van Riebeeck in 1710. This andesite-paved square witnessed the seat of VOC power, colonial trials, and the milestones of Jakarta’s history.',
    voucher: '15% off classic spiced coffee and authentic poffertjes overlooking Fatahillah Square.',
  },
  'wp-jkt-kt-02': {
    description: 'A 17th-century Dutch wooden drawbridge over the Kali Besar canal.',
    promo: 'Free extra selendang mayang and coconut milk',
    story:
      'Built in 1628 as the Ophaalbrug van Batavia, this red ironwood drawbridge could be raised so VOC spice boats could sail in from the harbour to the city centre.',
    voucher: 'A free extra portion of traditional Betawi selendang mayang with pandan palm-sugar syrup.',
  },
  'wp-jkt-kt-03': {
    description: "Jakarta's oldest trading port, active since the 12th-century Pajajaran kingdom.",
    promo: '20% off a grilled fish set with sambal dabu-dabu',
    story:
      'Sunda Kelapa has been busy since the 12th century as the main port of the Sunda Kingdom. Its docks are still home to the wooden Pinisi schooners that sail across the archipelago.',
    voucher: '20% off grilled pomfret in sweet soy sauce with coastal sambal dabu-dabu.',
  },
  'wp-jkt-gd-01': {
    description: "A heritage building keeping the 'Patekoan' free-tea tradition of Kapitan Gan Djie.",
    promo: '15% off premium oolong tea',
    story:
      "The 'Patekoan' (eight teapots) tradition was started by Kapitan Gan Djie in the early 19th century: eight pots of tea were set out by the road every day, free for travellers and tired workers.",
    voucher: '15% off a traditional ceramic-pot oolong or Batavia jasmine tea service.',
  },
  'wp-jkt-gd-02': {
    description: 'A legendary Peranakan food alley, home to Kopi Es Tak Kie since 1927.',
    promo: 'Rp 5,000 off iced black or milk coffee',
    story:
      "Gang Gloria has been the food artery of Glodok's Chinatown since colonial times. Kopi Es Tak Kie, founded by Liong Kwie Tjong in 1927, has served its robusta-arabica coffee for generations.",
    voucher: 'Rp 5,000 off every glass of authentic iced black coffee from the 1927 recipe.',
  },
  'wp-jkt-gd-03': {
    description: "Jakarta's oldest Chinese temple, founded in 1650 by Chinese Lieutenant Guo Xun Guan.",
    promo: 'Buy 2 boxes of pia, get a free mini kue keranjang',
    story:
      "Kim Tek Ie (Golden Virtue) has stood since 1650. It is a symbol of inter-ethnic harmony and one of Java's oldest places of Tridharma worship and Cap Go Meh celebrations.",
    voucher: 'A free mini banana-leaf kue keranjang when you buy 2 boxes of Petak Sembilan red bean pia.',
  },
  'wp-jkt-lb-01': {
    description: 'Historic open space, once Waterlooplein, with a monument by Henk Ngantung.',
    promo: '10% off chocolate-cheese toast and young coconut',
    story:
      'Once called Waterlooplein (Lion Square) in southern Batavia, it is home to the West Irian Liberation Monument, inaugurated by President Sukarno in 1963 and designed by artist Henk Ngantung.',
    voucher: '10% off wholewheat toast with fresh young coconut ice, perfect after a walk.',
  },
  'wp-jkt-lb-02': {
    description: 'Two great houses of worship facing each other, linked by the Silaturahim Tunnel.',
    promo: '15% off chilled bir pletok herbal drink',
    story:
      'The neo-Gothic Cathedral opened in 1901 with 60-metre wrought-iron spires. Directly opposite stands Istiqlal Mosque by architect F. Silaban, the largest mosque in Southeast Asia, designed to symbolise independence.',
    voucher: '15% off traditional non-alcoholic Betawi bir pletok, a spiced drink for tired walkers.',
  },
  'wp-jkt-lb-03': {
    description: 'The oldest neo-Renaissance theatre, built under Daendels and Raffles.',
    promo: 'Free mini homemade chocolate praline',
    story:
      'First built as a bamboo theatre on Thomas Stamford Raffles’ initiative in 1814, it became a neo-Renaissance hall by architect J.C. Schultze in 1821. The First Youth Congress met here in 1926.',
    voucher: 'Two free artisanal pralines with every apple pie or hot chocolate.',
  },
  'wp-jkt-mc-01': {
    description: 'Where Sukarno and Hatta read the Proclamation of Independence on 17 August 1945.',
    promo: '15% off Bung Karno Gayo kopi tubruk',
    story:
      'In the yard of Pegangsaan Timur 56, at 10 a.m. on a Friday in Ramadan 1945, the red-and-white flag sewn by Fatmawati was raised for the first time as Indonesia Raya was sung.',
    voucher: '15% off strong kopi tubruk, the independence fighters’ favourite, with fried cassava.',
  },
  'wp-jkt-mc-02': {
    description: "A shady park by P.A.J. Moojen, Indonesia's first garden-city design.",
    promo: 'Free iced sweet tea with every gado-gado',
    story:
      'Taman Suropati (Burgemeester Bisschopplein) was built in 1920 as the heart of Menteng, ringed by mahogany trees and six sculptures by renowned ASEAN artists.',
    voucher: 'A free glass of jasmine iced sweet tea with every gado-gado in rich peanut sauce.',
  },
  'wp-jkt-mc-03': {
    description: 'The capital’s arts centre, on the former estate of modern painting pioneer Raden Saleh.',
    promo: '10% off roti gambang and coffee with milk',
    story:
      'Cikini was once the zoo and palace of master painter Raden Saleh Syarif Bustaman in 1852. In 1968, under Governor Ali Sadikin, it became Taman Ismail Marzuki, a training ground for Indonesian artists.',
    voucher: '10% off classic cinnamon roti gambang and iced kampung coffee on the Cikini terrace.',
  },
  'wp-jkt-sb-01': {
    description: 'A 30-hectare natural lake supporting the ecosystem of South Jakarta.',
    promo: 'Extra savoury serundeng and duck egg',
    story:
      'Setu Babakan has been the Betawi Cultural Village since 2000, protecting its freshwater ecosystem and serving as a last stronghold of Jakarta’s indigenous arts.',
    voucher: 'Free extra toasted coconut serundeng and fried shallots on every charcoal-cooked duck-egg kerak telor.',
  },
  'wp-jkt-sb-02': {
    description: 'Traditional Betawi houses with gigi balang ornaments and a mask-dance studio.',
    promo: '10% off ondel-ondel batik scarves',
    story:
      "Bapang houses are known for gabled roofs carved with 'gigi balang' ornaments, symbols of the honesty, resolve, and patience of the Betawi people.",
    voucher: '10% off handmade stamped batik with iconic Monas and ondel-ondel motifs.',
  },
  'wp-jkt-sb-03': {
    description: 'Lakeside stalls for traditional Betawi dodol and pandan cendol.',
    promo: 'Buy 1 basket of dodol, get a jar of kembang goyang free',
    story:
      'Stirring Betawi dodol in a large copper pan for 8 hours non-stop is a symbol of mutual help and family ties before the Eid holiday.',
    voucher: 'A free jar of crispy kembang goyang with every basket of black sticky-rice dodol.',
  },
};

// Sample hazard alerts the backend returns in demo mode (ids start with "demo-").
export const HAZARDS_EN: Record<string, { title: string; description: string }> = {
  'demo-tahura-licin': {
    title: 'Slippery path after rain near the Dutch Cave',
    description: 'Wear shoes with good grip and keep away from the cliff edge.',
  },
  'demo-sundakelapa-rob': {
    title: 'Tidal flooding around the Sunda Kelapa docks',
    description: 'High tide can flood the road near the docks. Take the higher path.',
  },
};
