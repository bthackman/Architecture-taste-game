# 2. Broadening the library: what the magazines and juries pick

Research agent 2, 2026-12-19. Companion data: `2-library.json` (one object per precedent).

## Summary

- **124 new candidate precedents**, none repeating the 35 already in the game. **50 are Canadian (40%)**, heavy on the Prairies and the West (Winnipeg, Calgary, Edmonton, Saskatoon, Vancouver, Victoria, Whistler, Prince George) and with Atlantic Canada, Quebec, Ontario and the North included.
- Era spread: antiquity (to 500): 1; 500-1750: 9; 1750-1900: 2; 1900-1945: 7; 1945-1975: 25; 1975-1999: 13; 2000-2019: 42; 2020-2026: 25.
- **29 are flagged `divisive: true`.** These are works the critics fight over (Boston City Hall, Portland Building, CMHR, Vancouver House, Sagrada Família's 2026 completion, Heydar Aliyev, the Charleroi EUmies winner). Some deliberately put pressure on his favourites: Safdie's Vancouver Library Square and Zumthor's cooler Kunsthaus Bregenz.
- Every entry has a magazine article or award page as `source`. Image candidates are Wikimedia Commons file pages where they exist. Recent Canadian work (2021 to 2026) is often not yet on Commons. Those entries point to the Canadian Architect or RAIC page, and the image has to come from there or from the architect's site. Each entry has an `image_note` saying which case applies.

## JSON fields
`key, name, architect, year` (negative = BCE)`, era, city, country, canadian, type, note` (why it matters for taste)`, lenses` (form/order/space/light/tectonics/site/use/atmos)`, rounds` (detail/plan/section/interior)`, divisive, source{label,url}, images[]` (Commons file pages)`, image_note, image_fallback` (page to pull images from when Commons is empty or thin). Some entries cite Wikipedia as the source because no magazine article could be verified. Their award context is given in the note.

## How each source curates (and what it is biased toward)

### Architectural Record (US, since 1891)
- **What it rewards:** buildings that are finished, photographed well and resolved: clear ideas, high craft and convincing photographs. Its annual franchises act as filters. *Record Houses* (eight houses a year; all in the Americas for 2026) favours the site-specific, crafted single-family house. *Record Interiors* favours inventive fit-outs, which this year meant small apartments, restaurants and libraries. *Building Types Study* groups work by programme. *Good Design Is Good Business* rewards design that is shown to have paid off for a client. *Record Products* is product-led. *Guess the Architect* is already a recognition game.
- **Biases:** US-centric and, for houses, wealthy-client-centric. It leans toward professional consensus over polemic, and toward big-name firms in feature stories. Canada shows up mostly as Vancouver and Toronto houses (for example D'Arcy Jones's Brick House, Record Houses 2026). It tends to run the photogenic hero shot rather than the plan.
- **Use in the game:** the "Record pick" is a good stand-in for *polished North American professional consensus*. Pair a Record House with a Canadian Architect award-winner and ask which he'd rather have designed. That splits polish from ideas.

### DETAIL (Munich, since 1961)
- **What it rewards:** construction logic. Every feature comes with 1:20 sections, material specs and a thematic issue (Masonry, Timber, Solid Construction, Refurbishment). The DETAIL Award (527 entries in 2024) and its reader vote reward work where *how it's built is the idea*: single-material houses (Florian Nagler's Bad Aibling research houses, *Einfach Bauen*), timber inside old industrial sheds (Gare Maritime), robotic timber (Wangen Tower), and repair of ruins (Astley Castle).
- **Biases:** German-speaking and Northern European. It favours sober, sustainable, "honest" tectonics and is suspicious of spectacle and postmodern image-making. It under-represents the Global South and North America. Most of the full content is behind the paywall.
- **Use in the game:** the source for **detail rounds**. "Which wall section is truer to its material?" and "Spot the move: what makes this junction work?" Its sections are the closest thing the game has to an answer key for technical rounds.

### Canadian Architect (Toronto, since 1955)
- **What it rewards:** the *Awards of Excellence* are given to unbuilt or in-progress projects, judged on ideas. The *Governor General's Medals* (RAIC with the Canada Council) are given to built work and are covered in depth by the magazine. The 2025 Awards of Excellence jury said it valued projects "grounded in their context" *without* neo-traditionalism, innovation that "avoids trends", modesty, housing prototypes, Indigenous and cultural work, sensitive additions, and **infrastructure as landmark**. The 2026 GG jury wanted work that "showed us something new". It found sustainability had stopped being a differentiator because everyone was doing it well. More than half the 2026 medals went to infrastructure (gh3*'s Windermere fire hall, 5468796's parkade, Patkau's Kìwekì Point).
- **Biases:** a small, close-knit jury pool, so certain firms recur (5468796, gh3*, Patkau, MJMA, KPMB, MacKay-Lyons). It leans toward Ontario and Quebec, with the Prairies represented mainly through Winnipeg and Edmonton. It strongly prefers quiet, contextual, ethically framed work over formal spectacle. Building reviews do sometimes go after controversial projects (CMHR, Woodward's).
- **Use in the game:** the main Canadian feed and the best fit for Benjamin's RAIC Syllabus context. Its stated values (contextual, modest, not trendy) can be named as a "jury lens", and his choices can be scored against it.

### Award lists as curated judgement
| Award | What it signals | Bias to name in-game |
|---|---|---|
| RAIC Governor General's Medals | Canadian built excellence, every two years | Same firms recur; currently weighted to infrastructure and reconciliation themes |
| AIA Twenty-five Year Award | What *survived* 25 years | Retrospective; shows taste that has settled over time |
| Aga Khan Award | Social and cultural fit in Muslim-majority contexts; craft | Values process and community over image |
| Pritzker | A body of work; lately humane, low-key practices (Kéré 2022, Liu Jiakun 2025, Radić 2026) | Recent juries prefer the "quiet radical" |
| EUmies | European reuse, housing and transformation (Grand Parc 2019, Gare Maritime 2022, Charleroi 2026) | Strongly anti-demolition; rewards rough, unpolished reuse |
| RIBA Stirling | Best UK building of the year; recently housing (Goldsmith St 2019, Appleby Blue 2025, Lion Green Road 2026) | Increasingly social and housing-led |
| Wood Design & Building Awards | Timber craft and mass timber | Material advocacy |
| WAF | Global, festival format | Rewards presentable, photogenic projects |

## How the game can use editorial framing

1. **"The critic's pick" vs. your pick.** After he chooses between two precedents, reveal what a named jury or magazine chose and *why*, in one line taken from its stated criteria. Over time, show agreement rates by source ("You agree with DETAIL 71% of the time, with Record Houses 44%, with GG juries 63%"). That gives him a map of which tastemakers he aligns with, which is more useful than a single score.
2. **Jury-lens mode.** Before a round, give him a jury brief ("2025 CA jury: contextual, modest, avoids trends") and ask him to pick as that jury would. Then ask him to pick as *he* would. The gap between the two answers is his personal taste.
3. **"New in the magazines" monthly round.** Each month, add five to eight fresh precedents from the newest issues (Record Houses and Record Interiors, the DETAIL theme issue, CA features, GG or CA Award years). Mark them "unseen by the canon". Without time-tested consensus behind them, his judgement is tested most directly.
4. **Then vs. now (taste drift).** Pair works whose reputation has flipped: Trellick Tower, Boston City Hall, Centre Pompidou, Portland Building, Ontario Science Centre (closed 2024). Show the contemporary reviews against today's verdict. This teaches that taste is historical.
5. **Detail rounds sourced from DETAIL.** Use 1:20 sections (Klippan, Bad Aibling, Gare Maritime, Nuns' Island station, Chicken Point Cabin) for "which junction is better resolved" and "name the move" questions.
6. **Divisive flag.** For entries marked `divisive: true`, show a split meter ("critics split 50/50") instead of a verdict. These rounds should reward a well-argued position, not agreement.
7. **Canada first, every day.** At least one of every four daily cards should be Canadian, and at least one Canadian card each week should be from the Prairies, so the 25%+ Canadian rule holds in what he actually plays, not just in the library.

## Gaps and caveats
- Some 2023 to 2026 Canadian projects (Arbour House, Windermere, Muscowpetung, MOAPAA, Kìwekì Point, 900 Saint-Jacques) are probably not on Commons yet. Their images will need to come from the cited RAIC or CA page or from the architect.
- Canadian Architect (`canadianarchitect.com` without `www`) is still blocked from the container. CA URLs here were confirmed through search results, not fetched directly, except the 2025 awards jury piece and the 2026 GG commentary.
- DETAIL's main articles are paywalled. Benjamin's account would unlock the 1:20 drawings for detail rounds.
- Completion years for very recent projects are approximate (taken from the award year minus one or two).
- Some Commons images came from a top-hit category search. Spot-check entries whose `image_note` says "category search" before downloading.

## Sources consulted
- RAIC, 2026 GG Medals: https://raic.org/news/the-2026-governor-generals-medals-in-architecture-honour-exceptional-building-across-canada/
- RAIC, 2024 GG Medals: https://raic.org/news/the-2024-governor-generals-medals-in-architecture-honour-exceptional-building-across-canada/
- Canadian Architect, 2025 Awards jury comments: https://canadianarchitect.com/contextual-innovation-jury-comments-on-the-2025-canadian-architect-awards-of-excellence/
- Canadian Architect, On the 2026 GG Awards: https://canadianarchitect.com/on-the-2026-governor-generals-awards-what-does-architecture-need-to-do-now/
- Architectural Record, Record Houses topic page: https://www.architecturalrecord.com/articles/topic/324-record-houses
- Architectural Record, Record Interiors 2026: https://www.architecturalrecord.com/articles/18105-record-interiors-2026
- Architectural Record, 2026 EUmies: https://www.architecturalrecord.com/articles/18149-renovation-and-reuse-projects-in-belgium-and-slovenia-honored-with-2026-eumies-awards
- Architectural Record, 2025 Stirling: https://www.architecturalrecord.com/articles/17799-witherford-watson-manns-appleby-blue-almshouse-in-south-london-wins-2025-stirling-prize
- Architectural Record, 2026 Pritzker: https://www.architecturalrecord.com/articles/18073-smiljan-radi-wins-the-2026-pritzker-prize
- DETAIL, Award 2024: https://www.detail.de/de_en/drei-hauptpreise-beim-detail-award-2024
- AIA, Twenty-five Year Award 2026: https://www.aia.org/design-excellence/award-winners/twenty-five-year-award-2026-philip-merrill-environmental-center
- Dezeen, Stirling 2026: https://www.dezeen.com/?p=2374516

## Index of precedents
Canadian entries first, then everything else in date order. Each name links to its source.

| key | name | architect | year | place | CA | lenses | rounds | divisive |
|---|---|---|---|---|---|---|---|---|
| igloochurch | [Our Lady of Victory Church (Igloo Church)](https://en.wikipedia.org/wiki/Igloo_Church) | Brother Maurice Larocque (builder) | 1960 | Inuvik, Canada | y | form, tectonics, site | section | yes |
| massey | [Massey College](https://en.wikipedia.org/wiki/Massey_College,_Toronto) | Ron Thom | 1963 | Toronto, Canada | y | order, tectonics, atmos | plan, detail, interior |  |
| scarborough | [Scarborough College (UTSC Science and Humanities wings)](https://en.wikipedia.org/wiki/University_of_Toronto_Scarborough) | John Andrews | 1966 | Toronto, Canada | y | form, site, tectonics | section | yes |
| placebonaventure | [Place Bonaventure](https://en.wikipedia.org/wiki/Place_Bonaventure) | Ray Affleck / ARCOP | 1967 | Montreal, Canada | y | tectonics, use, order | section | yes |
| precieuxsang | [Église du Précieux-Sang](https://www.canadianarchitect.com/eglise-precieux-sang/) | Étienne Gaboury | 1968 | Winnipeg, Canada | y | form, light, atmos | section, interior |  |
| osc | [Ontario Science Centre](https://canadianarchitect.com/why-raymond-moriyama-matters/) | Raymond Moriyama | 1969 | Toronto, Canada | y | site, space, form | section, plan |  |
| nunsisland | [Nuns' Island Esso Station](https://en.wikipedia.org/wiki/Nuns%27_Island_gas_station) | Ludwig Mies van der Rohe | 1969 | Montreal, Canada | y | order, tectonics | detail, plan |  |
| wag | [Winnipeg Art Gallery](https://www.canadianarchitect.com/winnipeg-art-gallery/) | Gustavo da Roza | 1971 | Winnipeg, Canada | y | form, tectonics, site | plan, detail |  |
| stboniface | [Saint-Boniface Cathedral (rebuilt within ruins)](https://canadianarchitect.com/in-memoriam-etienne-joseph-gaboury-1930-2022/) | Étienne Gaboury (with Denis Lussier and Gilles Prud'homme) | 1972 | Winnipeg, Canada | y | site, form, atmos | section, plan |  |
| roythomson | [Roy Thomson Hall](https://en.wikipedia.org/wiki/Roy_Thomson_Hall) | Arthur Erickson | 1982 | Toronto, Canada | y | form, space | section, interior | yes |
| stalbertplace | [St. Albert Place](https://en.wikipedia.org/wiki/St._Albert_Place) | Douglas Cardinal | 1983 | St. Albert, Alberta, Canada | y | form, site, tectonics | plan, detail |  |
| vpl | [Vancouver Public Library, Central Branch (Library Square)](https://en.wikipedia.org/wiki/Vancouver_Public_Library) | Moshe Safdie with DA Architects | 1995 | Vancouver, Canada | y | form, space, use | plan, interior | yes |
| sharpcentre | [Sharp Centre for Design, OCAD](https://en.wikipedia.org/wiki/Sharp_Centre_for_Design) | Will Alsop with Robbie/Young + Wright | 2004 | Toronto, Canada | y | form, site | section | yes |
| hydroplace | [Manitoba Hydro Place](https://www.canadianarchitect.com/climate-controlled/) | KPMB Architects with Smith Carter; Transsolar | 2009 | Winnipeg, Canada | y | light, tectonics, use | section |  |
| woodwards | [Woodward's redevelopment](https://www.canadianarchitect.com/constructing-vancouver-the-role-of-the-patron-a-conversation-with-ian-gillespie-and-gregory-henriqu/) | Henriquez Partners Architects | 2010 | Vancouver, Canada | y | use, site, order | plan, section | yes |
| skatingshelters | [Winnipeg Skating Shelters](https://canadianarchitect.com/book-review-warming-huts-a-decade-of-art-and-architecture-on-ice/) | Patkau Architects | 2011 | Winnipeg, Canada | y | tectonics, form, site | detail |  |
| spiritgarden | [Spirit Garden, Prince Arthur's Landing](https://www.canadianarchitect.com/raic-journal-power-indigenous-placemaking/) | Brook McIlroy with Ryan Gorrie | 2011 | Thunder Bay, Canada | y | site, tectonics, use | detail, plan |  |
| twohulls | [Two Hulls House](https://www.canadianarchitect.com/governor-general-two-hulls-house-mackay-lyons-sweetapple/) | MacKay-Lyons Sweetapple Architects | 2011 | Nova Scotia, Canada | y | site, tectonics, order | section, detail, plan |  |
| thebow | [The Bow](https://en.wikipedia.org/wiki/The_Bow_(skyscraper)) | Foster + Partners with Zeidler | 2012 | Calgary, Canada | y | form, tectonics | plan | yes |
| cmhr | [Canadian Museum for Human Rights](https://www.canadianarchitect.com/difficult-harmonies/) | Antoine Predock | 2014 | Winnipeg, Canada | y | form, space, light | section, interior | yes |
| widc | [Wood Innovation and Design Centre](https://en.wikipedia.org/wiki/Wood_Innovation_and_Design_Centre) | Michael Green Architecture | 2014 | Prince George, BC, Canada | y | tectonics, order | detail, section |  |
| halifaxlib | [Halifax Central Library](https://www.canadianarchitect.com/governor-generals-halifax/) | schmidt hammer lassen with Fowler Bauld & Mitchell | 2014 | Halifax, Canada | y | form, space, use | section, interior |  |
| rabbitsnare | [Rabbit Snare Gorge](https://www.canadianarchitect.com/governor-general-rabbit-snare-gorge-omar-gandhi/) | Omar Gandhi Architect | 2014 | Inverness, Cape Breton, Canada | y | form, site, atmos | section, detail |  |
| studiobell | [Studio Bell, National Music Centre](https://www.canadianarchitect.com/music-of-the-spheres/) | Allied Works Architecture | 2016 | Calgary, Canada | y | form, tectonics, atmos | section, detail | yes |
| audain | [Audain Art Museum](https://www.canadianarchitect.com/audain-museum-canadian-winner-2018-riba-international-prize/) | Patkau Architects | 2016 | Whistler, Canada | y | site, order, light | section, plan |  |
| lassonde | [Pavillon Pierre Lassonde, Musée national des beaux-arts du Québec](https://en.wikipedia.org/wiki/Mus%C3%A9e_national_des_beaux-arts_du_Qu%C3%A9bec) | OMA with Provencher_Roy | 2016 | Quebec City, Canada | y | form, order, light | section |  |
| remai | [Remai Modern](https://www.canadianarchitect.com/governor-generals-medal-winner-remai-modern/) | KPMB Architects with Architecture49 | 2017 | Saskatoon, Canada | y | form, order, site | section, plan |  |
| brockcommons | [Brock Commons Tallwood House](https://en.wikipedia.org/wiki/Brock_Commons_Tallwood_House) | Acton Ostry Architects | 2017 | Vancouver, Canada | y | tectonics, order | section, detail | yes |
| daniels | [Daniels Faculty, One Spadina](https://en.wikipedia.org/wiki/John_H._Daniels_Faculty_of_Architecture,_Landscape,_and_Design) | NADAAA with Adamson Associates and ERA | 2017 | Toronto, Canada | y | light, space, order | section, interior |  |
| doubleduplex | [Double Duplex](https://canadianarchitect.com/design-with-type/) | Batay-Csorba Architects | 2017 | Toronto, Canada | y | form, use, tectonics | plan, section, detail |  |
| nac | [National Arts Centre renewal](https://en.wikipedia.org/wiki/National_Arts_Centre) | Diamond Schmitt Architects (renewal); Fred Lebensold / ARCOP (1969) | 2017 | Ottawa, Canada | y | form, light, site | plan, interior |  |
| gillesvigneault | [Salle Gilles-Vigneault](https://canadianarchitect.com/governor-generals-medal-winner-gilles-vigneault-performance-hall/) | Atelier TAG with Jodoin Lamarre Pratte | 2017 | Saint-Jérôme, Quebec, Canada | y | atmos, space, tectonics | interior, section |  |
| calgarylib | [Calgary Central Library](https://www.canadianarchitect.com/editorial-cultivating-connection-at-the-calgary-central-library/) | Snøhetta with DIALOG | 2018 | Calgary, Canada | y | form, space, light, site | section, interior |  |
| bordenpool | [Borden Park Natural Swimming Pool](https://canadianarchitect.com/governor-generals-medal-winner-borden-park-natural-swimming-pool/) | gh3* | 2018 | Edmonton, Canada | y | site, order, use | plan, detail |  |
| vanhouse | [Vancouver House](https://en.wikipedia.org/wiki/Vancouver_House) | Bjarke Ingels Group with DIALOG | 2020 | Vancouver, Canada | y | form, site | plan | yes |
| parkade | [9th Avenue Parkade + Innovation Centre (Parkade of the Future)](https://canadianarchitect.com/proofing-the-future-9th-avenue-parkade-innovation-centre-calgary-alberta/) | 5468796 Architecture with Kasian | 2021 | Calgary, Canada | y | use, order, tectonics | section, detail |  |
| qaumajuq | [Qaumajuq, Winnipeg Art Gallery Inuit centre](https://canadianarchitect.com/letting-the-light-out-qaumajuq-winnipeg-manitoba/) | Michael Maltzan Architecture with Cibinel Architecture | 2021 | Winnipeg, Canada | y | form, light, space | interior, section |  |
| cornishlib | [Cornish Library renewal](https://www.canadianarchitect.com/healing-a-divide-cornish-library-winnipeg-manitoba/) | Public City Architecture | 2021 | Winnipeg, Canada | y | site, light, use | plan, interior |  |
| veilhouse | [Veil House](https://canadianarchitect.com/two-canadian-firms-win-project-of-the-year-at-waf/) | 5468796 Architecture | 2022 | Winnipeg, Canada | y | light, form, tectonics | detail, section, interior |  |
| pumphouse | [Pumphouse (James Avenue Pumping Station)](https://canadianarchitect.com/pumphouse-palimpsest-pumphouse-winnipeg-manitoba/) | 5468796 Architecture | 2022 | Winnipeg, Canada | y | tectonics, use, order | section, detail |  |
| acehotel | [Ace Hotel Toronto](https://raic.org/news/the-2026-governor-generals-medals-in-architecture-honour-exceptional-building-across-canada/) | Shim-Sutcliffe Architects with Atelier Ace | 2022 | Toronto, Canada | y | tectonics, atmos, space | interior, detail |  |
| kingcitylib | [King City Public Library and Seniors Centre](https://canadianarchitect.com/2024-governor-generals-medals-in-architecture/) | Kongats Architects | 2023 | King City, Ontario, Canada | y | light, form, use | section, interior |  |
| contemporarycgy | [Contemporary Calgary (Centennial Planetarium reuse)](https://canadianarchitect.com/contemporary-calgary/) | Jack Long / Long & Associates (1967); GGA-Architecture with KPMB (reuse) | 2024 | Calgary, Canada | y | form, tectonics, use | section, interior |  |
| windermerefire | [Windermere Fire Station No. 31](https://raic.org/news/the-2026-governor-generals-medals-in-architecture-honour-exceptional-building-across-canada/) | gh3* | 2024 | Edmonton, Canada | y | order, form, use | plan, detail |  |
| moapaa | [Museum of Aboriginal Peoples' Art and Artifacts](https://canadianarchitect.com/contextual-innovation-jury-comments-on-the-2025-canadian-architect-awards-of-excellence/) | SPECTACLE | 2024 | Lac La Biche, Alberta, Canada | y | site, use, atmos | plan, interior |  |
| muscowpetung | [Muscowpetung Powwow Arbour](https://raic.org/news/the-2026-governor-generals-medals-in-architecture-honour-exceptional-building-across-canada/) | Oxbow Architecture with Richard Kroeker | 2024 | Muscowpetung Saulteaux Nation, Saskatchewan, Canada | y | tectonics, site, use | detail, section |  |
| arbourhouse | [Arbour House](https://raic.org/news/the-2026-governor-generals-medals-in-architecture-honour-exceptional-building-across-canada/) | Patkau Architects | 2024 | Victoria, Canada | y | site, tectonics, light | section, detail |  |
| 900stjacques | [900 Saint-Jacques](https://canadianarchitect.com/contextual-innovation-jury-comments-on-the-2025-canadian-architect-awards-of-excellence/) | Chevalier Morales and Brian Elsden Burrows (Le Groupe Architex) | 2024 | Montreal, Canada | y | order, use, site | plan, detail |  |
| brickhouse | [Brick House](https://www.architecturalrecord.com/articles/18385-in-vancouver-darcy-jones-architects-designs-a-surprising-split-level-residence) | D'Arcy Jones Architects | 2025 | Vancouver, Canada | y | order, tectonics, space | section, plan, interior |  |
| kiweki | [Kìwekì Point](https://raic.org/news/the-2026-governor-generals-medals-in-architecture-honour-exceptional-building-across-canada/) | Patkau Architects | 2025 | Ottawa, Canada | y | site, atmos | plan, section |  |
| parthenon | [Parthenon](https://en.wikipedia.org/wiki/Parthenon) | Iktinos and Kallikrates (Phidias, sculptor) | 438 BCE | Athens, Greece | n | order, form, tectonics | detail, plan |  |
| hagiasophia | [Hagia Sophia](https://en.wikipedia.org/wiki/Hagia_Sophia) | Anthemius of Tralles and Isidore of Miletus | 537 | Istanbul, Turkey | n | light, space, tectonics | section, interior |  |
| ise | [Ise Grand Shrine](https://en.wikipedia.org/wiki/Ise_Grand_Shrine) | Unknown (rebuilt every 20 years) | 690 | Ise, Japan | n | tectonics, atmos, site | detail |  |
| thoronet | [Le Thoronet Abbey](https://en.wikipedia.org/wiki/Le_Thoronet_Abbey) | Cistercian builders | 1175 | Le Thoronet, France | n | light, atmos, tectonics | interior, section |  |
| chartres | [Chartres Cathedral](https://en.wikipedia.org/wiki/Chartres_Cathedral) | Unknown master builders | 1220 | Chartres, France | n | light, tectonics, order | section, detail |  |
| alhambra | [Alhambra, Court of the Lions](https://en.wikipedia.org/wiki/Alhambra) | Nasrid builders | 1380 | Granada, Spain | n | atmos, order, light | plan, detail |  |
| laurentian | [Laurentian Library vestibule](https://en.wikipedia.org/wiki/Laurentian_Library) | Michelangelo | 1559 | Florence, Italy | n | form, space, order | interior, detail |  |
| rotonda | [Villa La Rotonda](https://en.wikipedia.org/wiki/Villa_La_Rotonda) | Andrea Palladio | 1570 | Vicenza, Italy | n | order, site, form | plan |  |
| katsura | [Katsura Imperial Villa](https://en.wikipedia.org/wiki/Katsura_Imperial_Villa) | Prince Toshihito and Toshitada (builders) | 1620 | Kyoto, Japan | n | order, site, space | plan, interior |  |
| sancarlino | [San Carlo alle Quattro Fontane](https://en.wikipedia.org/wiki/San_Carlo_alle_Quattro_Fontane) | Francesco Borromini | 1641 | Rome, Italy | n | form, light, order | plan, interior |  |
| soane | [Sir John Soane's Museum](https://en.wikipedia.org/wiki/Sir_John_Soane%27s_Museum) | Sir John Soane | 1824 | London, UK | n | light, space, atmos | interior, section |  |
| stegenevieve | [Bibliothèque Sainte-Geneviève](https://en.wikipedia.org/wiki/Biblioth%C3%A8que_Sainte-Genevi%C3%A8ve) | Henri Labrouste | 1851 | Paris, France | n | tectonics, order, light | section, interior, detail |  |
| robie | [Robie House](https://en.wikipedia.org/wiki/Frederick_C._Robie_House) | Frank Lloyd Wright | 1910 | Chicago, USA | n | order, form, space | plan, section |  |
| villamuller | [Villa Müller](https://en.wikipedia.org/wiki/Villa_M%C3%BCller) | Adolf Loos | 1930 | Prague, Czech Republic | n | space, order, atmos | section, interior |  |
| savoye | [Villa Savoye](https://en.wikipedia.org/wiki/Villa_Savoye) | Le Corbusier | 1931 | Poissy, France | n | order, form, space | plan, section |  |
| maisonverre | [Maison de Verre](https://en.wikipedia.org/wiki/Maison_de_Verre) | Pierre Chareau with Bernard Bijvoet | 1932 | Paris, France | n | tectonics, light, use | detail, interior |  |
| casadelfascio | [Casa del Fascio](https://en.wikipedia.org/wiki/Casa_del_Fascio_(Como)) | Giuseppe Terragni | 1936 | Como, Italy | n | order, form | plan, detail | yes |
| mairea | [Villa Mairea](https://en.wikipedia.org/wiki/Villa_Mairea) | Alvar Aalto | 1939 | Noormarkku, Finland | n | tectonics, atmos, site | plan, detail, interior |  |
| skogskyrkogarden | [Skogskyrkogården (Woodland Cemetery)](https://en.wikipedia.org/wiki/Skogskyrkog%C3%A5rden) | Gunnar Asplund and Sigurd Lewerentz | 1940 | Stockholm, Sweden | n | site, atmos | plan |  |
| eames | [Eames House (Case Study House No. 8)](https://en.wikipedia.org/wiki/Eames_House) | Charles and Ray Eames | 1949 | Los Angeles, USA | n | tectonics, use, order | detail, interior |  |
| farnsworth | [Farnsworth House](https://en.wikipedia.org/wiki/Farnsworth_House) | Ludwig Mies van der Rohe | 1951 | Plano, Illinois, USA | n | order, tectonics, site | detail, plan |  |
| unite | [Unité d'Habitation](https://en.wikipedia.org/wiki/Unit%C3%A9_d%27habitation) | Le Corbusier | 1952 | Marseille, France | n | use, tectonics, order | section, plan | yes |
| saynatsalo | [Säynätsalo Town Hall](https://en.wikipedia.org/wiki/S%C3%A4yn%C3%A4tsalo_Town_Hall) | Alvar Aalto | 1952 | Jyväskylä, Finland | n | site, order, tectonics | plan, detail |  |
| ronchamp | [Notre-Dame du Haut, Ronchamp](https://en.wikipedia.org/wiki/Notre_Dame_du_Haut) | Le Corbusier | 1955 | Ronchamp, France | n | form, light, atmos | section, interior |  |
| tourette | [Couvent Sainte-Marie de La Tourette](https://en.wikipedia.org/wiki/Sainte_Marie_de_La_Tourette) | Le Corbusier with Iannis Xenakis | 1960 | Éveux, France | n | light, site, tectonics | section, detail |  |
| nordicpavilion | [Nordic Pavilion, Venice Biennale](https://en.wikipedia.org/wiki/Nordic_Pavilion) | Sverre Fehn | 1962 | Venice, Italy | n | light, tectonics, site | section, detail |  |
| castelvecchio | [Museo di Castelvecchio](https://en.wikipedia.org/wiki/Castelvecchio_Museum) | Carlo Scarpa | 1964 | Verona, Italy | n | tectonics, order, light | detail, interior |  |
| vannaventuri | [Vanna Venturi House](https://en.wikipedia.org/wiki/Vanna_Venturi_House) | Robert Venturi | 1964 | Philadelphia, USA | n | form, order | plan | yes |
| searanch | [Sea Ranch Condominium One](https://en.wikipedia.org/wiki/The_Sea_Ranch,_California) | MLTW (Moore Lyndon Turnbull Whitaker) | 1965 | Sea Ranch, California, USA | n | site, form, tectonics | section, plan |  |
| klippan | [St. Peter's Church, Klippan](https://en.wikipedia.org/wiki/St._Peter%27s_Church,_Klippan) | Sigurd Lewerentz | 1966 | Klippan, Sweden | n | tectonics, atmos, light | detail, interior |  |
| bostoncityhall | [Boston City Hall](https://en.wikipedia.org/wiki/Boston_City_Hall) | Kallmann McKinnell & Knowles | 1968 | Boston, USA | n | form, order, tectonics | section | yes |
| masp | [São Paulo Museum of Art (MASP)](https://en.wikipedia.org/wiki/S%C3%A3o_Paulo_Museum_of_Art) | Lina Bo Bardi | 1968 | São Paulo, Brazil | n | tectonics, use, site | section, interior |  |
| exeter | [Phillips Exeter Academy Library](https://en.wikipedia.org/wiki/Phillips_Exeter_Academy_Library) | Louis Kahn | 1971 | Exeter, New Hampshire, USA | n | order, light, space | section, plan, interior |  |
| canlis | [Can Lis](https://en.wikipedia.org/wiki/Can_Lis) | Jørn Utzon | 1972 | Porto Petro, Mallorca, Spain | n | site, light, order | plan, interior |  |
| trellick | [Trellick Tower](https://en.wikipedia.org/wiki/Trellick_Tower) | Ernő Goldfinger | 1972 | London, UK | n | form, use | section | yes |
| bagsvaerd | [Bagsværd Church](https://en.wikipedia.org/wiki/Bagsv%C3%A6rd_Church) | Jørn Utzon | 1976 | Bagsværd, Denmark | n | light, space, form | section, interior |  |
| pompidou | [Centre Pompidou](https://en.wikipedia.org/wiki/Centre_Pompidou) | Renzo Piano and Richard Rogers | 1977 | Paris, France | n | tectonics, use, form | section, detail | yes |
| brion | [Brion Tomb](https://en.wikipedia.org/wiki/Brion_tomb) | Carlo Scarpa | 1978 | San Vito d'Altivole, Italy | n | tectonics, atmos, site | detail |  |
| portland | [Portland Building](https://en.wikipedia.org/wiki/Portland_Building) | Michael Graves | 1982 | Portland, Oregon, USA | n | form | detail | yes |
| dhaka | [National Parliament House (Jatiya Sangsad Bhaban)](https://en.wikipedia.org/wiki/Jatiya_Sangsad_Bhaban) | Louis Kahn | 1982 | Dhaka, Bangladesh | n | form, light, order | plan, section |  |
| iimb | [Indian Institute of Management Bangalore](https://en.wikipedia.org/wiki/Indian_Institute_of_Management_Bangalore) | B. V. Doshi | 1983 | Bangalore, India | n | light, order, site | plan, section |  |
| churchlight | [Church of the Light](https://en.wikipedia.org/wiki/Church_of_the_Light) | Tadao Ando | 1989 | Ibaraki, Osaka, Japan | n | light, atmos, tectonics | interior, detail |  |
| kandalama | [Heritance Kandalama](https://en.wikipedia.org/wiki/Heritance_Kandalama) | Geoffrey Bawa | 1994 | Dambulla, Sri Lanka | n | site, atmos | section |  |
| bregenz | [Kunsthaus Bregenz](https://en.wikipedia.org/wiki/Kunsthaus_Bregenz) | Peter Zumthor | 1997 | Bregenz, Austria | n | light, tectonics, order | section, detail |  |
| bilbao | [Guggenheim Museum Bilbao](https://en.wikipedia.org/wiki/Guggenheim_Museum_Bilbao) | Frank Gehry | 1997 | Bilbao, Spain | n | form, site | section | yes |
| sendai | [Sendai Mediatheque](https://en.wikipedia.org/wiki/Sendai_Mediatheque) | Toyo Ito | 2001 | Sendai, Japan | n | tectonics, space, light | section, plan |  |
| chickenpoint | [Chicken Point Cabin](https://olsonkundig.com/projects/chicken-point-cabin/) | Olson Kundig (Tom Kundig) | 2002 | Hayden Lake, Idaho, USA | n | tectonics, site, use | detail, section |  |
| seattlelib | [Seattle Central Library](https://en.wikipedia.org/wiki/Seattle_Central_Library) | OMA / Rem Koolhaas with LMN | 2004 | Seattle, USA | n | use, form, space | section, interior | yes |
| quintamonroy | [Quinta Monroy](https://en.wikipedia.org/wiki/Quinta_Monroy) | ELEMENTAL (Alejandro Aravena) | 2004 | Iquique, Chile | n | use, order | plan, section | yes |
| moriyamahouse | [Moriyama House](https://en.wikipedia.org/wiki/Moriyama_House) | Ryue Nishizawa (SANAA) | 2005 | Tokyo, Japan | n | order, use, site | plan |  |
| bardill | [Atelier Bardill](https://en.wikipedia.org/wiki/Valerio_Olgiati) | Valerio Olgiati | 2007 | Scharans, Switzerland | n | tectonics, form, atmos | detail, section |  |
| kait | [KAIT Workshop](https://en.wikipedia.org/wiki/Kanagawa_Institute_of_Technology) | Junya Ishigami | 2008 | Atsugi, Japan | n | order, space, light | plan, interior |  |
| ningbo | [Ningbo History Museum](https://en.wikipedia.org/wiki/Ningbo_Museum) | Wang Shu (Amateur Architecture Studio) | 2008 | Ningbo, China | n | tectonics, form, site | detail |  |
| osloopera | [Oslo Opera House](https://en.wikipedia.org/wiki/Oslo_Opera_House) | Snøhetta | 2008 | Oslo, Norway | n | site, form, use | section |  |
| neuesmuseum | [Neues Museum](https://en.wikipedia.org/wiki/Neues_Museum) | David Chipperfield Architects with Julian Harrap | 2009 | Berlin, Germany | n | tectonics, atmos, order | interior, detail |  |
| teshima | [Teshima Art Museum](https://en.wikipedia.org/wiki/Teshima_Art_Museum) | Ryue Nishizawa with Rei Naito | 2010 | Teshima, Japan | n | atmos, light, site | section, interior |  |
| housena | [House NA](https://en.wikipedia.org/wiki/Sou_Fujimoto) | Sou Fujimoto | 2011 | Tokyo, Japan | n | space, order | section | yes |
| heydaraliyev | [Heydar Aliyev Center](https://en.wikipedia.org/wiki/Heydar_Aliyev_Center) | Zaha Hadid Architects | 2012 | Baku, Azerbaijan | n | form, space | section, interior | yes |
| baitrouf | [Bait Ur Rouf Mosque](https://en.wikipedia.org/wiki/Bait_Ur_Rouf_Mosque) | Marina Tabassum | 2012 | Dhaka, Bangladesh | n | light, tectonics, atmos | section, interior |  |
| astley | [Astley Castle](https://inspiration.detail.de/en/article/astley-castle-in-nuneaton-warwickshire-2801) | Witherford Watson Mann | 2012 | Nuneaton, UK | n | tectonics, site, atmos | detail, section |  |
| westvillage | [West Village (Xicun Dayuan)](https://en.wikipedia.org/wiki/Liu_Jiakun) | Jiakun Architects (Liu Jiakun) | 2015 | Chengdu, China | n | use, order, site | plan, section |  |
| elbphil | [Elbphilharmonie](https://en.wikipedia.org/wiki/Elbphilharmonie) | Herzog & de Meuron | 2017 | Hamburg, Germany | n | form, site, atmos | section, interior | yes |
| grandparc | [Grand Parc Bordeaux transformation](https://en.wikipedia.org/wiki/Lacaton_%26_Vassal) | Lacaton & Vassal with Druot and Hutin | 2017 | Bordeaux, France | n | use, light, tectonics | section, detail | yes |
| biobio | [Teatro Regional del Biobío](https://www.architecturalrecord.com/articles/18073-smiljan-radi-wins-the-2026-pritzker-prize) | Smiljan Radić with Gabriela Medrano and Ricardo Serpell | 2018 | Concepción, Chile | n | light, form, tectonics | section, detail |  |
| goldsmith | [Goldsmith Street](https://en.wikipedia.org/wiki/Goldsmith_Street) | Mikhail Riches with Cathy Hawley | 2019 | Norwich, UK | n | order, use, tectonics | plan, detail |  |
| badaibling | [Research Houses, Bad Aibling (Einfach Bauen)](https://inspiration.detail.de/en/article/building-affordably-building-simply-interview-florian-nagler-5942) | Florian Nagler Architekten | 2020 | Bad Aibling, Germany | n | tectonics, order | detail, section |  |
| garemaritime | [Gare Maritime](https://www.detail.de/de_en/gare-maritime-von-neutelings-riedijk) | Neutelings Riedijk Architects | 2020 | Brussels, Belgium | n | tectonics, space, use | section, detail, interior |  |
| applebyblue | [Appleby Blue Almshouse](https://www.architecturalrecord.com/articles/17799-witherford-watson-manns-appleby-blue-almshouse-in-south-london-wins-2025-stirling-prize) | Witherford Watson Mann Architects | 2023 | London, UK | n | tectonics, use, atmos | plan, detail |  |
| charleroi | [Palais des Expositions renovation](https://www.architecturalrecord.com/articles/18149-renovation-and-reuse-projects-in-belgium-and-slovenia-honored-with-2026-eumies-awards) | AgwA with Architecten Jan de Vylder Inge Vinck | 2025 | Charleroi, Belgium | n | use, tectonics, space | section, interior | yes |
| cerronegro | [Casa Cerro Negro](https://www.architecturalrecord.com/articles/18384-in-perus-coastal-desert-leggett-and-cahuas-designs-a-fully-open-air-and-off-grid-retreat-from-modern-life) | Leggett & Cahuas | 2025 | Lima region, Peru | n | site, atmos, tectonics | plan, section |  |
| fifthaveapt | [Fifth Avenue Apartment](https://www.architecturalrecord.com/articles/18106-diller-scofidio-renfro-rebuilds-a-manhattan-apartment-to-house-museum-quality-art-and-its-collector) | Diller Scofidio + Renfro | 2025 | New York, USA | n | space, light, use | interior, plan |  |
| roomcloset | [Room in Front of the Closet](https://www.architecturalrecord.com/articles/18112-within-a-compact-bucharest-apartment-stuffstudio-creates-an-inventively-transformable-living-space) | StuffStudio | 2025 | Bucharest, Romania | n | use, space | interior, plan, detail |  |
| sagrada | [Basílica de la Sagrada Família](https://www.architecturalrecord.com/articles/7694-la-sagrada-familia-by-jordi-faul%C3%AE-and-anoche) | Antoni Gaudí; completion by Jordi Faulí | 2026 | Barcelona, Spain | n | form, light, tectonics | interior, section | yes |
| obamacenter | [Obama Presidential Center](https://www.architecturalrecord.com/articles/18328-records-primer-on-us-presidential-libraries) | Tod Williams Billie Tsien Architects | 2026 | Chicago, USA | n | form, site, use | section, plan | yes |
