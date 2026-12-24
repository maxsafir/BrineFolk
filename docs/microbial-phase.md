# Microbial phase

This is the only phase in scope for now. Later phases are not designed yet.

You are one cell on the dark floor of the sea. You eat, grow and rise through five layers of water to the sunlit surface. Each time you outgrow a layer, everything around you shrinks: the giants of one layer are the snacks of the next.

## Original by design

The game is its own work. Do not copy Spore's name, interface, creatures, parts, art, music, levels or text, or those of any other game. Our own choices are the cut-paper and ink look, the living letters of the title, the side-on view, the climb toward light, the five layers, the jelly bodies with visible insides, the part shapes, the names, the life story drawn as layers of sea floor, the turning points, the gifts and the generated sound.

Broad ideas we learned from:

- **Spore:** build with your hands, see it at once, let parts do things, and show how a life so far shapes what comes next. [Review](https://www.gamedeveloper.com/game-platforms/analysis-integrated-character-creation-in-spore)
- **Modern Warfare (2019):** change a part's form instead of climbing levels, with [a price for every gain](https://www.gamesradar.com/call-of-duty-modern-warfare-gunsmith-system).
- **Plague Inc:** [new abilities can turn up mid-run](https://plagueinc.wiki.gg/wiki/Mutation), and points earned in play buy the next step. Our tree of life, its branches, its look and everything on it are our own.

## Look

Everything should look made by hand. Shapes are cut paper with uneven edges, creatures have ink outlines, flat colors and pen-dot shadows, and each layer has its own scenery and palette. Avoid glass panels, soft glows, gradients on panels and rows of equal cards. The lettering is [Londrina Solid](https://github.com/marcelommp/Londrina-Typeface) by the Londrina Solid Authors, under the Open Font License.

Each layer mixes at least two hues: one in the shadows and another in the light. Dark weeds pass close to the lens along the edges of the screen, and slanted shafts of light swing behind everything.

## What keeps it lively

These came from looking at why the game felt dull. On average only 1.4 other creatures were on screen, nothing showed that you were growing, and bites had no weight.

- **Living water, not crowded:** about three creatures and a dozen bites are in view, few of them bigger than you. Bodies slide past each other instead of blocking the way, and peaceful creatures never hurt you by brushing past.
- **Hunters that matter:** one comes after you at a time, a few times a minute. It closes in, shivers under a red mark, then lunges in a straight line. A hit takes about a third of your health or more. A miss leaves it dizzy, unable to bite and easier to hurt. After two misses, or once you are far enough away, it gives up. Sea events and giants can still bring more.
- **Growth spurts:** a layer is climbed in three steps. At each step you burst bigger, the rest of the world shrinks, and hunters you have outgrown flee. You never fall back below a spurt you have had.
- **The growth bar:** your own creature swims along it, gulps when you gulp and flinches when you are hit. It passes the shadows of the creatures you are about to outgrow, and ends at the layer's goals.
- **Feasts:** eighteen quick bites in a row start six seconds of faster swimming, stronger bites, a wider mouth and double DNA from food.
- **Swimmers:** small green cells travel in groups and scatter from you. Each is worth two bites.
- **Cysts:** dash into one three times and it cracks. Inside is a gene, a pile of food, DNA, or somebody hungry.
- **Weight:** the water holds still for a blink on hard hits, and the camera leans in. Turning off shaking in the settings turns both off.
- **Music:** a small beat fills out as you eat and opens up in a feast. A drum still warns of hunters.

Learned from: [Soren Johnson on Spore's cell stage](https://www.designer-notes.com/spore-my-view-of-the-elephant/), [an early hands-on with it](https://gamespot.com/articles/spore-exclusive-hands-on-from-cell-to-civilization/1100-6195809/), [players on purpose in a microbe game](https://community.revolutionarygamesstudio.com/t/there-is-a-lack-of-purpose-in-the-game/7827), [a survey of game feel](https://arxiv.org/pdf/2011.09201) and [a look at small, frequent rewards](https://jboger.substack.com/p/the-secret-sauce-of-vampire-survivors).

## Start, pause and end

- **Main menu:** continue, start a new kind, see fossils, change settings.
- **Opening:** a sleeping cell sinks to the dark floor, wakes and gets its name.
- **Settings:** music, sounds, shaking, less flashing, how harsh the water is, and a list of keys.
- **Pause:** Escape stops the water.
- **Ending:** your cell reaches the light, its past bodies swim by, and the imagined descendant walks in. Then you see the numbers of your run and pass on one gift.

Any key such as Space skips the opening and the ending.

## Two things to spend

- **DNA** is earned by eating, studying new species, beating creatures and rising a layer. It is spent for good on the tree of life. Test bots earned roughly 700 to 950 DNA in one full climb, which took them 10 to 25 minutes. The whole tree costs almost 1,900, so nobody gets everything.
- **Energy** is what a body can keep running. Every part, gene, skin and inner body uses some while fitted, and repeats of the same part cost more each time. Refitting is free.

## Tree of life

Four branches grow out of your creature: feeding, moving, fighting and living. They hold 20 parts, 9 genes, 5 inner bodies, 5 of the 6 skins and 12 lasting traits. You start with a few of them.

- **Mutations:** two free random branches turn up in every layer.
- **Absorbed genes:** beaten creatures sometimes drop a gene, which can jump far ahead on the tree. The giant of each layer always drops one if it has something new.
- **Rivals adapt:** hunters grow tougher, faster or fiercer depending on which branches you lean on. The dots in the corner of the tree show how much.

## Creature editor

- **Parts:** 20 parts with 3 forms each. Drag them on, move them, size them, stretch them, spin them and copy them. A long part reaches further but does its main job less well. Parts off the middle line come in pairs.
- **Genes:** each part has 2 sockets. A gene changes what the part does and shows on it.
- **Body:** 6 thickness grips, 6 bend grips, length, depth and 6 skins.
- **Insides:** 3 places for working bodies that show through the skin.
- **Saved bodies:** 3 places to keep a body and swap back to it.
- **Paint:** 5 colors, a color for any single part, 12 patterns, and sliders for pattern size, pattern strength and see-through skin.
- **Place matters:** tails push best pointing straight back, sun catchers work best on top, spikes hurt what touches their tips, and a mouth only bites what is in front of it.
- **Words:** pictures and meters carry the meaning. One short line appears on hover.

## Five layers, five rules

| Layer | Rule | Its own goal |
| --- | --- | --- |
| The Silt | Warm vents cough up food. | Eat food from the vents |
| Glowbeds | Touching a spark scares hunters away and speeds you up. | Touch sparks |
| Rose Haze | Currents carry you, your food and everyone else. | Ride the currents |
| Greenlight | Viruses latch on and drain you until you dash. | Shake off viruses |
| Skin of the Sea | Moving sunbeams burn bare skin, but feed bodies that catch light. | Cross the sunbeams |

To rise, you need a full growth meter and two of three goals: study new species, beat the giant, or meet the layer's own goal. The third is optional and pays DNA like the others.

## Mouths

- **Plant mouth:** eats plants it touches.
- **Meat mouth:** bites hardest, and only eats meat.
- **Whirl mouth:** draws in plants from all around. Pen strokes in the water show how far.
- **Drinking mouth:** sucks in any food ahead of it. On living prey it holds on for about three seconds and heals you as it drinks. Dash to let go.

Food that is being drawn in moves along with you, so it never swings past.

## Giants

One giant rules each layer. It turns up once you are a fifth of the way through and never strays far. While it is out of sight, a badge with its picture shows the way. Each has one trick and gives it away in time. After a trick it is dizzy for a moment: it cannot bite, and hits count for more than double.

| Giant | Trick | Sign |
| --- | --- | --- |
| Old Gristle | Charges | Shivers first |
| The Lamplighter | Fades out of sight | Reappears when hurt |
| Mother Churn | Breathes in and pulls you close | Warms in color, and a dash breaks free |
| Nine-in-One | Sheds young ones that hunt you, up to eight | Wobbles, and loses some health each time |
| Shutface | Shuts, and bites do almost nothing | Turns pale while shut |

## Calling and friends

Press F near a creature that is not hunting you. It answers with a closing ring. Call again as the ring meets the dotted mark, three times in all, and it becomes a friend. Calling too early scares it.

A friend swims and fights beside you, up to three at once. Its whole kind stops hunting you until you bite one of them. Friends count toward living together and living gently in the life story.

## Field book

The book (top right) holds all 32 species. Staying close to a creature draws it into the book, with its name, size, parts, strengths and home layers.

## Splitting

When you leave the editor with a changed body, your cell divides. You are the new shape, and the old one swims away.

## Sea events

Now and then the water changes for a short while: a bloom of food, marine snow, a hunting party whose hunters pay double, calm water that brings out guests, or something huge that swims through. When it comes, hide beside a rock. One bite takes most of your health. It leaves scraps behind.

## Partners

Tiny guests drift by. Catch one and choose: eat it for DNA now, or keep it. A kept partner lives on your body, helps all the time and takes a small share of your food. There is room for two, or three with the Open door trait.

| Partner | Help |
| --- | --- |
| Rowers | Swim faster |
| Green guests | Grow a little by themselves |
| Night lights | Hunters notice you later |
| Bodyguards | Hits hurt less |
| Cleaners | Poison and viruses fade fast |
| Brewers | More DNA from food |

## Life story and gifts

The life story (L key) stacks every evolution, partner, giant and choice in the layer where it happened. Four scales sum up how you live:

| Scale | Moved by |
| --- | --- |
| Plants or meat | What you eat |
| Gentle or fierce | Species studied against creatures beaten |
| Sturdy or swift | Your body and the branches you buy |
| Alone or together | Partners kept against partners eaten, and daughter cells |

- **Turning points:** after each of the first four layers you pick one of three ways to go. Each helps at once and pushes the scales for good.
- **Gifts:** where a scale rests decides one of three gifts, so there are 12 in all. The screen says what each would mean in a many-celled age, and shows an imagined descendant built from your own body, colors and parts.
- **That age is not built.** The gifts and the descendant are only a preview. Nothing in the game leads there yet.
- **Heirlooms:** at the surface you pass one gift on. It gives your next kind a small, real head start.
- **Fossils:** every kind that reaches the surface is kept on the fossil shelf.

## Evidence and what the game does with it

| What research shows | In the game |
| --- | --- |
| Water's drag swamps inertia at this scale. A bacterium that stops pushing coasts only about 0.1 ångström. [1] | Cells stop almost at once. |
| *E. coli* tails cost about 2 to 8% of its protein, and extra tails stop adding speed after about five. [3] | Tails use energy, and each one adds less speed than the last. |
| Prey size is a basic limit on what a protist can eat. [2] | Anything well below your size, up to about 60% of it, is swallowed whole. |
| Bacteria pick up useful genes from other species, such as one for catching light. [4] | Beaten creatures can drop a gene you do not have yet. |
| A light-catching gene helped starving *Vibrio* survive. [4] | Sun catchers heal you, more so near the surface. |
| Some single cells, the warnowiids, have an eye-like organ with a cornea-like layer built from mitochondria. [5] | Single cells here can have eyes. |
| *Paramecium* fires tiny harpoons that can push some hunters away. [6] | Stingers strike back when you are bitten. |
| Microbes living under a deep-sea vent make food without sunlight. [7] | Vents are the food source of the dark first layer. |
| Glowing algae make the grazers that touch them let go. [8] | Sparks startle hunters. |
| Viruses kill about 20 to 40% of the bacteria in surface seawater every day. [9] | Virus swarms rule the fourth layer. |
| Bacteria can store pieces of a virus's DNA and resist it afterwards. [10] | The virus memory trait. |
| Harsh sunlight damages drifting algae, and some make sunscreens. [11] | Sunbeams burn unless you evolve sunscreen or catch light. |
| Some algae catch food with a long thread that can coil up in milliseconds. [12] | The lasso reels in food. |
| *Vorticella* beats a ring of hairs to draw food in on a current. [13] | The whirl mouth draws plants in from all around. |
| *Tokophrya*, a ciliate, catches prey on the tips of its tentacles, and the prey's insides flow through them. [34] | The drinking mouth holds on to living prey and drinks. |
| Many microbes float with hollow gas pockets. [14] | Floats help you swim up. |
| Glass diatom shells give strong mechanical protection. [15] | The glass skin is the toughest and heaviest. |
| *Loxodes* senses gravity with a tiny weight inside the cell. [16] | The balance stone sharpens turns. |
| Ciliates have two kinds of nucleus, one busy and one kept in reserve. [17] | The second core gives more DNA from food. |
| Bacteria attached to the termite microbe *Mixotricha* push it along. [18] | Rowers make you faster. |
| Ciliates of the genus *Euplotidium* that carry intact bacterial defenders were not eaten by a hunter in tests. [19] | Bodyguards soften hits. |
| Algae living in *Paramecium* give it sugar and oxygen, and get shelter in return. [20] | Green guests feed you a little. |
| Glowing bacteria help a small squid hide its outline from below. [21] | Night lights make hunters notice you later. |
| Resident microbes can keep harmful ones out of a gut. [22] | Cleaners clear poison and viruses. |
| Some bacteria live on what others leave behind. [23] | Brewers squeeze more from your food. |
| A third horn on the alga *Ceratium* may help it avoid grazers. This is a suggestion, not proof. [24] | Horns make you look too big to swallow. |
| Chalk plates probably protect some algae from grazing and strong sun. Protection from viruses is less certain. [25] | Chalk skin blocks sunburn and most viruses. |
| *Giardia* holds on with a disc that partly works by suction. [26] | Suckers let you rest on rocks. |
| Some single cells react to touch with electric signals. [27] | Feelers sense hunters early. |
| Dead bits sink from the surface for weeks and feed the deep. [28] | Marine snow is a food event. |
| Living with a predator pushed a single-celled alga to form many-celled groups within 50 weeks. [29] | How you live shapes your descendant. |
| A molecule from bacteria makes the closest living relatives of animals form colonies. [30] | Partners push you toward living together. |
| Resting algae from Baltic mud grew again after almost 7,000 years. [31] | The game opens with a sleeping cell waking on the sea floor, and sleeping cysts drift through the water. |
| The green alga *Chlamydomonas* swims a breaststroke with two whips and has an orange eyespot. [35] | Green swimmers row with two whips and carry a red-orange spot. |
| Some ciliates release proteins into the water that steer growth and mating. [32] | Creatures can answer each other's calls. |
| Many single-celled creatures reproduce by dividing in two. [33] | Your cell splits when it changes. |

## Invented for play

- All speeds, sizes, prices and strengths are game balance, not measurements.
- No real cell has fins, jaws or a face like these.
- Sizes on the scale bar and in the species log follow the game's own scale. All species are made up.
- What genes, skins, traits and inner bodies do is simplified: a second core does not really earn anything, and a balance stone does not really make cells nimble.
- Calling is a game. Real cells signal with chemicals, mostly to their own kind, and do not make friends across species.
- A dividing cell makes two near copies. It does not leave its old shape behind.
- The giants, their tricks, the huge visitor, and all names and notes in the field book are made up.
- Daughter cells that fight beside you, giants that carry genes, and rivals that answer your choices within minutes are game ideas.
- Vents puff out the same green food you find elsewhere. Real vent microbes are not plants.
- Hunters that take turns, warn you and lunge are made for play.
- Growth spurts, feasts, loose DNA that drifts to you, and what hides inside cysts are game ideas. So is the way green swimmers flee together.
- Jets, sea event timing, horns that work on every hunter, and how strongly each partner helps are game ideas. The cleaners, night lights and brewers borrow from guts, squid and bacteria, not from cells carrying partners like these.
- The gifts, the descendant, the turning points and heirlooms are made up. Nobody can read a cell's future from how it lives.
- You can redesign the body at any time. Real lineages cannot.
- Real evolution has no direction and no goal. The climb toward light is a story choice.

## Sources

1. Purcell, [Life at low Reynolds number](https://www.gwern.net/doc/science/1977-purcell.pdf), 1977
2. Montagnes et al., [Selective feeding behaviour of key free-living protists](https://www.int-res.com/articles/ame2008/53/a053p083.pdf), 2008
3. [Physics of swimming and its fitness cost](https://www.ncbi.nlm.nih.gov/pmc/articles/PMC11836070/)
4. Gómez-Consarnau et al., [Proteorhodopsin and survival during starvation](https://pmc.ncbi.nlm.nih.gov/articles/PMC2860489), 2010
5. Gavelis et al., [Eye-like ocelloids are built from different endosymbiotically acquired components](https://www.nature.com/articles/nature14593.pdf), 2015
6. [The Arsenal of *Paramecium*](https://proteinspotlight.org/back_issues/003), Protein Spotlight
7. McNichol et al., [Primary productivity below the seafloor at deep-sea hot springs](https://pmc.ncbi.nlm.nih.gov/articles/PMC6042141), 2018
8. [Glowing plankton and their grazers](https://www.sciencedaily.com/releases/2019/06/190617110538.htm), on Prevett et al., 2019
9. [Share of surface prokaryotes killed by viruses each day](https://bionumbers.hms.harvard.edu/bionumber.aspx?id=106625), from Suttle, 2007
10. Barrangou et al., [CRISPR provides acquired resistance against viruses in prokaryotes](https://pure.psu.edu/en/publications/crispr-provides-acquired-resistance-against-viruses-in-prokaryote/), 2007
11. [UV harm and sunscreens in phytoplankton](https://doi.org/10.3389/fmars.2022.1022957), Frontiers in Marine Science, 2022
12. [The haptonema of haptophyte algae](https://pmc.ncbi.nlm.nih.gov/articles/PMC6398456), Biology Open, 2019
13. Pepper et al., [Feeding currents of *Vorticella*](https://pmc.ncbi.nlm.nih.gov/articles/PMC2874229), 2009
14. Walsby, [Gas vesicles](https://pmc.ncbi.nlm.nih.gov/articles/PMC372955), 1994
15. Hamm et al., [Architecture and material properties of diatom shells provide effective mechanical protection](https://www.nature.com/articles/nature01416), 2003
16. Romanova and Moroz, [Parallel evolution of gravity sensing](https://www.frontiersin.org/articles/10.3389/fcell.2024.1346032/full), 2024
17. Rzeszutek et al., [Programmed genome rearrangements in ciliates](https://pmc.ncbi.nlm.nih.gov/articles/PMC7599177), 2020
18. Fu et al., [Bacteria that propel *Mixotricha*](https://pmc.ncbi.nlm.nih.gov/articles/PMC12483993), ISME Journal, 2025
19. [Defense by epixenosomes on *Euplotidium itoi*](https://core.ac.uk/display/80230967)
20. Jenkins, [The *Paramecium* and *Chlorella* partnership](https://pmc.ncbi.nlm.nih.gov/articles/PMC10994274), 2024
21. Nyholm and McFall-Ngai, [The squid and *Vibrio* partnership](https://pmc.ncbi.nlm.nih.gov/articles/PMC8440403), 2021
22. Buffie and Pamer, [Microbiota-mediated colonization resistance against intestinal pathogens](https://pmc.ncbi.nlm.nih.gov/articles/PMC4194195), 2013
23. Smith et al., [The Classification and Evolution of Bacterial Cross-Feeding](https://www.frontiersin.org/article/10.3389/fevo.2019.00153), 2019
24. Bertolo et al., [Horns of *Ceratium hirundinella*](https://agris.fao.org/search/ru/records/65de1e320f3e94b9e5cab5a5), 2010
25. Monteiro et al., [Why marine phytoplankton calcify](https://pmc.ncbi.nlm.nih.gov/articles/PMC4956192), 2016
26. Woessner et al., [The *Giardia* ventral disc](https://pmc.ncbi.nlm.nih.gov/articles/PMC3294447), 2012
27. de Peyer and Deitmer, [Touch currents in *Stylonychia*](https://cob.silverchair.com/jeb/article-pdf/3194811/jexbio_88_1_73.pdf), 1980
28. NOAA, [What is marine snow?](https://oceanservice.noaa.gov/facts/marinesnow.html)
29. Herron et al., [*De novo* origins of multicellularity in response to predation](https://link.springer.com/article/10.1038/s41598-019-39558-8), 2019
30. Alegado et al., [A bacterial molecule triggers colonies in choanoflagellates](https://pmc.ncbi.nlm.nih.gov/articles/PMC3463246), 2012
31. Bolius et al., [Resurrection of a diatom after 7000 years from anoxic Baltic Sea sediment](https://www.ncbi.nlm.nih.gov/pmc/articles/PMC11742256/), 2025
32. Alimenti et al., [Two pheromones from the Antarctic ciliate *Euplotes focardii*](https://pmc.ncbi.nlm.nih.gov/articles/PMC9229436), 2022
33. OpenStax, [Characteristics of protists](https://openstax.org/books/biology-2e/pages/23-2-characteristics-of-protists), Biology 2e
34. Rudzinska, [The fine structure and function of the tentacle in *Tokophrya infusionum*](https://rupress.org/jcb/article/25/3/459/16602/THE-FINE-STRUCTURE-AND-FUNCTION-OF-THE-TENTACLE-IN), 1965
35. Leptos et al., [Phototaxis of *Chlamydomonas*](https://pmc.ncbi.nlm.nih.gov/articles/PMC7616094), 2023
