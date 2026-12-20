// Cut It Out! — the word bank: every tile in the game.
// Written as words separated by spaces; "word*3" means three tiles of it.
// The groups below only make the list easier to read and edit: the game never
// sorts by kind. Every tile goes into one big pile and is dealt out at random.
// Keep it clean: no swears, nothing sexual. Anything else is fair game.
(function (root) {
  'use strict';
  const LIST = `
the*10 a*8 an*3 and*6 or*3 but*3 nor of*6 to*6 in*4 on*4 at*3 for*4 with*4 from*2 by*2
up*2 down*2 out*2 off*2 over*2 under about*2 into*2 onto after before during until while
like*3 than*2 so*2 if*2 because then*2 too*2 also very*3 just*2 only really*2 almost
not*4 no*3 yes*2 maybe never always*2 sometimes often again still already soon now*2
here*2 there*2 everywhere nowhere away back*2 together alone inside outside upstairs
is*6 are*3 was*3 were am*2 be*3 been being has*2 have*3 had do*3 does did
don't*2 can't*2 won't isn't didn't I'm*2 you're it's*2 let's*2 that's
can*3 will*3 would*2 could should must may might shall gotta gonna wanna
I*6 me*4 my*4 mine you*6 your*4 yours he*2 him his she*2 her*2 it*4 its
we*3 us*2 our*2 they*2 them*2 their myself yourself this*3 that*3 these those
who*2 what*3 where when why how*2 which whose
everyone everybody nobody somebody someone anyone something nothing everything
all*2 some*2 any every each both many much more*2 most less least few lots
one*2 two three four five six seven ten twelve hundred thousand million billion
first second last next other another half dozen double extra
.*10 ,*8 !*8 ?*8 's*6 ...*3 -*3 :*2 &*2 $*2 "*4 (*2 )*2 #
s*8 es*2 ing*5 ed*5 er*3 est*2 ly*3 y*2 un*2 re*2 ful*2 less*2 ness
0*2 1*2 2*2 3*2 4*2 5*2 6*2 7*2 8*2 9*2 100 24/7

oh*2 hey*2 wow*2 please*3 thanks sorry*2 hello goodbye help*2 ok okay ha*2 haha
oops uh-oh ugh yay hooray yikes whoa psst shh boo darn heck dang shoot gosh
oh-no welp duh hmm ahem bravo cheers yum eww achoo

time day night morning tonight tomorrow yesterday today week weekend year
birthday holiday Monday Friday summer winter vacation forever moment minute
midnight noon bedtime lunch breakfast dinner snack dessert brunch

man woman boy girl baby kid kids grandma grandpa mom dad mother father
brother sister cousin uncle aunt family friend*2 neighbor stranger teacher
boss doctor dentist nurse lawyer chef pilot farmer baker plumber janitor
cowboy pirate ninja wizard witch knight king queen prince princess robot alien
zombie vampire ghost mummy monster werewolf dragon unicorn mermaid elf giant
dwarf troll goblin genie superhero villain sidekick detective spy astronaut
clown magician mime referee coach mayor president sheriff mailman lifeguard
toddler teenager grownup nerd genius champion rookie celebrity fan tourist

dog*2 cat*2 puppy kitten hamster goldfish parrot pigeon chicken duck goose
turkey cow pig horse pony donkey goat sheep llama camel buffalo moose deer
bear panda koala kangaroo monkey gorilla sloth lion tiger cheetah zebra giraffe
elephant hippo rhino crocodile alligator snake lizard frog toad turtle snail
worm slug bee wasp spider ant mosquito butterfly squirrel raccoon skunk
possum beaver otter walrus penguin seal whale shark dolphin octopus squid
lobster crab jellyfish owl eagle flamingo peacock bat rat mouse hedgehog
platypus narwhal yak ferret weasel badger chipmunk dinosaur T-rex

pizza taco burrito burger hotdog sandwich nachos spaghetti noodles meatball
pancake waffle bacon eggs toast cereal oatmeal pickle cheese butter bread
bagel donut muffin cupcake cookie brownie cake pie pudding jelly jam honey
syrup ketchup mustard mayo salsa gravy soup salad broccoli carrot potato
tomato onion garlic corn beans peas lettuce cabbage banana apple orange
lemon grape cherry peach pineapple coconut watermelon strawberry avocado
popcorn pretzel chips candy gum chocolate marshmallow lollipop sprinkles
milk juice soda coffee tea lemonade smoothie milkshake water ice cream
sauce spice sugar salt pepper leftovers casserole meatloaf sushi tofu

house home room kitchen bathroom bedroom basement attic garage closet yard
garden porch roof door window wall floor ceiling stairs elevator hallway
school library hospital jail castle tower dungeon cave igloo tent cabin
farm barn zoo circus museum airport mall store*2 restaurant diner bakery
gym pool beach ocean island lake river swamp jungle desert forest mountain
volcano moon planet Mars space sky cloud rainbow sun star*2 street road
highway bridge town city country world*2 universe Antarctica Texas Paris
park playground church*1 theater stadium arcade carnival office factory

car truck bus van bike scooter skateboard train plane rocket boat ship
submarine canoe tractor taxi helicopter blimp spaceship wagon

phone*2 computer laptop tablet TV remote radio camera clock alarm toaster
microwave fridge oven blender vacuum lamp couch sofa chair table bed pillow
blanket rug mirror sink toilet bathtub shower towel soap shampoo toothbrush
toothpaste broom mop bucket hose ladder hammer wrench drill shovel rake
box bag backpack suitcase purse wallet umbrella key lock map balloon kite
ball bat glove helmet trophy medal crown wand sword shield cannon treasure
gold diamond ring necklace sock socks shoe shoes boots sandals slippers hat
wig toupee mustache beard glasses sunglasses pants shorts underwear pajamas
sweater jacket hoodie tuxedo dress skirt tie cape mask costume diaper
bib apron mittens scarf belt pocket button zipper tape glue scissors paper
pencil crayon marker sticker envelope letter note*2 book diary calendar
homework test report sign poster ticket coupon receipt money cash dollar
penny coin bill check credit gift present card*1 package candle fireworks
flashlight battery magnet rope chain net trampoline hammock swing slide

head face hair eye eyes eyebrow ear nose mouth lips teeth tooth tongue chin
neck shoulder arm elbow hand*1 finger thumb fist belly tummy knee leg foot
feet toe toes heel brain heart bones skin muscles armpit nostril beard sweat
burp hiccup sneeze snore tears smile frown wink yawn

love hate fear joy luck fun drama chaos magic science math history music
art dance song game*2 party*2 show movie story secret plan idea dream
nightmare joke prank riddle mystery problem question answer reason excuse
truth lie rumor gossip news trouble danger adventure accident mistake
disaster emergency surprise victory defeat revenge destiny karma vibe
power energy speed noise smell stink silence attitude manners style fashion
selfie meme video podcast channel internet password wifi email text emoji
hashtag robot*1 monster*1 rule law crime ransom reward demand deal price
sale budget tax bonus job work chores nap sleep bath shower*1 diet workout
contest race war peace treaty kingdom empire army team band club gang
recipe menu order delivery tip snooze

go*2 come*2 get*2 got give*2 take*2 make*2 made let put keep*2 bring send
see*2 look*2 watch hear listen feel touch taste smell*1 sniff lick bite
chew eat*2 ate drink swallow spit cook bake fry burn boil freeze melt
say*2 said tell*2 ask*2 answer*1 call yell scream shout whisper sing hum
laugh giggle cry sob cheer clap wave hug kiss*1 high-five tickle poke
slap punch kick push pull drag drop throw catch toss grab hold squeeze
run*2 walk jump hop skip dance*1 crawl climb swim fly ride drive steer
sit stand lie sleep*1 wake dream*1 snore*1 sneeze*1 burp*1 fart*1 toot
think*2 know*2 forget remember believe wonder guess hope wish want*3 need*3
love*1 like*1 hate*1 miss win lose find hide seek search follow chase
escape sneak steal borrow return buy sell pay owe cost save spend waste
build break fix smash crush rip tear cut paste glue*1 tape*1 paint draw
write read spell count learn teach study cheat*1 lie*1 pretend act play*2
work*1 quit start stop finish begin end try fail pass explode crash
destroy invade attack defend protect rescue kidnap*1 capture release
open close lock*1 unlock wash scrub flush clean sweep vacuum*1 iron fold
wear dress*1 shave brush comb shampoo*1 sweat*1 stink*1 smell
marry date dump ghost*1 text*1 post like*1 share follow*1 block unfriend
invent discover explore travel visit move stay leave arrive wait*2 hurry
grow shrink change become seem happen matter mean understand explain
promise apologize complain whine argue fight bargain beg demand*1 obey
behave panic relax chill vibe*1 party*1 celebrate dance*1 wiggle shake
spin roll bounce slip trip fall fell sink float hover zoom
yeet bonk boop sniffle mumble grumble babble wobble waddle

good*2 bad*2 great awesome amazing terrible horrible awful nice mean*1
happy sad mad angry grumpy cranky scared brave shy proud jealous lonely
bored tired sleepy hungry thirsty sick gross weird*2 strange normal crazy
silly goofy funny serious fancy classy tacky cheap expensive rich poor
big*2 small little*2 tiny huge giant*1 enormous tall short long fat skinny
old young new*2 ancient modern fresh rotten stale moldy sticky slimy
smelly stinky soggy crunchy crispy chewy juicy spicy salty sweet sour
bitter hot cold warm cool frozen wet dry dirty clean*1 messy neat
loud quiet soft hard fast slow quick lazy busy free wild tame cute ugly
pretty beautiful handsome gorgeous hairy bald fluffy fuzzy squishy lumpy
shiny sparkly glittery golden purple pink red blue green yellow orange*1
black white brown gray plaid polka-dot striped invisible magic*1 secret*1
evil wicked sneaky clever smart dumb stupid*1 dizzy nervous awkward
famous legendary epic basic random total extreme ultimate mega super
ok*1 fine perfect wrong right correct true false fake real important
dangerous safe lucky unlucky haunted cursed royal official illegal
hairy*1 sweaty itchy greasy grumpy*1 bossy nosy picky clumsy
romantic delicious disgusting adorable ridiculous suspicious mysterious
fabulous magnificent tremendous outrageous hilarious obnoxious

quickly slowly loudly quietly badly suddenly secretly totally actually
probably definitely seriously literally basically finally honestly
accidentally barely nearly exactly forever*1 immediately politely rudely
wildly happily sadly angrily madly deeply gently carefully
`;

  // tiles: [{ id, w }] in list order; ids never change between games
  function build() {
    const tiles = [];
    for (const tok of LIST.split(/\s+/)) {
      if (!tok) continue;
      const m = /^(.+?)\*(\d+)$/.exec(tok);
      const w = m ? m[1] : tok;
      const n = m ? +m[2] : 1;
      for (let i = 0; i < n; i++) tiles.push({ id: tiles.length, w });
    }
    return tiles;
  }

  const api = { LIST, TILES: build() };
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.CIO_WORDS = api;
})(typeof window !== 'undefined' ? window : globalThis);
