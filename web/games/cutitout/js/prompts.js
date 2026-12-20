// Cut It Out! — the prompts. There's no fixed deck: the game shuffles all of
// them and deals the next one each round, and only starts repeating once every
// prompt has had a turn. Add as many as you like, one per line. Keep them clean.
(function (root) {
  'use strict';
  const PROMPTS = `
Write a ransom note demanding the return of your favorite sock.
Write the warning label for a brand-new kind of cereal.
Explain to the principal why you were late.
Ask your neighbor to borrow something strange from their kitchen.
Explain to the grocery store clerk why there's a goat in your cart.
Write a jingle for a store that only sells wigs.
Write a fortune cookie message that's a little too honest.
Give a pep talk to a nervous turkey the week before Thanksgiving.
Write the first line of your autobiography.
Write a text to your mom after you broke something expensive.
Write a one-star review of the moon.
Write a five-star review of a really bad restaurant.
Describe your perfect day in as few words as possible.
Write the slogan for a new energy drink for grandmas.
Write the speech you'd give after winning a hot dog eating contest.
Explain the plot of your favorite movie, badly.
Leave a note for the person who keeps stealing your lunch from the office fridge.
Write a love letter from a pickle to a jar.
Write a breakup text from a cat to its owner.
Convince your parents to let you get a pet dragon.
Write the instructions for a board game nobody understands.
Write a motivational poster for a sloth.
Write the welcome sign for the world's worst theme park.
Describe what's really in the hot dogs.
Write the excuse a superhero gives for missing the big fight.
Write a note your dog would leave you if it could write.
Announce something shocking at the family reunion.
Write a toast for your best friend's wedding.
Write the menu special at a restaurant for monsters.
Write the rules posted at the entrance of a haunted house.
Ask the genie for your three wishes.
Explain why you need a raise.
Write what the GPS says when you take a wrong turn for the tenth time.
Give terrible advice to a new driver.
Write a warning to future generations.
Write what the aliens say when they finally land.
Write the tagline for a movie about a killer houseplant.
Write a postcard from your summer vacation in a volcano.
Describe your morning routine to a robot.
Write a complaint letter to the tooth fairy.
Write a thank-you note for the worst gift you ever got.
Write the first thing a baby would say if it could talk.
Write a note to leave on a car that parked across three spaces.
Explain to a time traveler from the 1800s what the internet is.
Write the out-of-office email for a pirate.
Write a Craigslist ad selling your little brother.
Write a horoscope that's way too specific.
Write the secret family recipe nobody should ever make.
Write a riddle that has no answer.
Write the speech a teacher gives on the last day of school.
Write the side effects of a new medicine.
Write a sign for the door of a teenager's bedroom.
Write what the cat is thinking at 3 AM.
Describe the inside of a kid's pizza arcade.
Summarize every superhero movie ever made.
Summarize the history of the world in one sentence.
Write the lyrics to a country song about your car.
Write the opening line of a terrible mystery novel.
Write a sign for a lemonade stand that's trying too hard.
Write a note from the hamster that escaped.
Write the fine print on a gym membership.
Write the rules for a game you just made up at recess.
Write the job listing for a royal food taster.
Write a message in a bottle from a stranded snowman.
Write the slogan for a dentist who hates teeth.
Write the voicemail greeting for a vampire.
Write the commercial for a vacuum that's a little too powerful.
Write a wanted poster for a criminal mastermind squirrel.
Write the speech a coach gives when the team is losing 100 to 0.
Write the safety demonstration for a flight on a dragon.
Describe your dream house.
Describe your nightmare roommate.
Write what you'd put on your gravestone.
Write the review you left for your last haircut.
Write a ransom note from the kids who took the TV remote.
Write a ransom note from a toddler who has your phone.
Write a ransom note from the dog who stole the Thanksgiving turkey.
Write a ransom note demanding more snacks.
Write a ransom note from someone who has kidnapped your garden gnome.
Write the note you leave when you eat your roommate's last cookie.
Write what the sign at the zoo says about the most dangerous animal.
Write the last words of a hot dog on the grill.
Write the speech you give when you're crowned king of the world.
Write the first law you'd pass as president.
Ask your boss for the day off for a really weird reason.
Explain to the police why you're dressed like a chicken.
Explain to your dentist why you haven't flossed.
Explain to the lifeguard why you can't swim.
Write a message to your future self.
Write a message to your past self.
Write the sign outside a really bad hotel.
Write the slogan for a shoe store for octopuses.
Write the pickup line a robot uses on a toaster.
Write a bedtime story in one breath.
Write a bedtime story that will keep kids awake all night.
Write the instructions on the back of a bottle of ketchup.
Write the motto for your family.
Write the warning on the door to the basement.
Write the welcome speech at a convention for clowns.
Write the slogan for a car that runs on pancakes.
Write what you'd yell while falling off a cliff in a cartoon.
Write the advice a grandpa gives at the dinner table.
Write a note to a new kid at school.
Write what the Wi-Fi password should be.
Write an apology letter to the vegetables you didn't eat.
Write the email that gets you fired on your first day.
Write the commercial for a gym for ghosts.
Write the sign at the entrance of a pirate ship.
Write a review of the last meal you ate.
Describe the plot of a sequel nobody asked for.
Write a headline from the newspaper in the year 3000.
Write a headline from your hometown newspaper.
Write what the weatherman says when he gives up.
Write the speech a zombie gives to the other zombies.
Write the sign in a store that only sells one thing.
Write what your stuffed animal says when you go to sleep.
Write what a mosquito tells its friends about you.
Write the prayer of a kid who forgot to study.
Write what a goldfish thinks about all day.
Write the slogan for a fast food place run by cats.
Write a review of your own cooking.
Write the rules for using the family bathroom.
Write the note you'd hide in a library book.
Write the label for a jar of mystery leftovers.
Write the commercial for a toy that's way too dangerous.
Write the battle cry of an army of ducks.
Write the speech the class clown gives at graduation.
Write a sign that would make people stop and stare.
Write the first line of a song that would top the charts.
Write the welcome message for a website nobody should visit.
Write the slogan for a new flavor of ice cream.
Write the name and description of a terrible new ice cream flavor.
Write what a squirrel would say if it won the lottery.
Write what the dog says after you come home from vacation.
Write the excuse for why your homework is missing.
Write the excuse for why you are covered in glitter.
Write the excuse for why there's a horse in the living room.
Explain to your parents why the car is on the roof.
Write a note to the Easter Bunny.
Write a letter to Santa asking for something weird.
Write the reply Santa sends to a naughty kid.
Write what the snowman says when spring comes.
Write the instructions for building a pillow fort.
Write the instructions for escaping a boring meeting.
Write the sign at the top of the world's scariest water slide.
Write the tagline for a reality show about grandmas.
Write the motto of a secret club.
Write the oath you take to join a secret society of snack lovers.
Write what a knight shouts before charging into battle with a spoon.
Write the speech a mother bird gives when the babies leave the nest.
Write a terrible slogan for a funeral home.
Write a review of the dentist from a shark.
Write a text from a ghost who just figured out how to use a phone.
Write a text from your grandma learning emojis.
Write the group chat message that starts all the drama.
Write the announcement on the loudspeaker at the mall.
Write the announcement your pilot makes right before landing.
Write what the cashier says after you pay with pennies.
Write the instructions on how to train your human.
Write the signs you'd see on a road trip through a cartoon.
Write the welcome sign for a town where everyone is a wizard.
Write the dating profile for a dinosaur.
Write the lunch-lady's secret.
Write what the principal says over the intercom on April Fools' Day.
Write the review of a museum full of rocks.
Write the slogan for a lawyer who is also a raccoon.
Write the warning on a box of very spicy chips.
Write the poem on a greeting card for someone who just lost a sock.
Write a greeting card for a really specific occasion.
Write the get-well-soon card for a robot.
Write the new national anthem.
Write a fortune for a fortune teller who can only see bad news.
Write a slogan for a dog's political campaign.
Write the campaign speech of a class president running against a hamster.
Write the commercial for a mattress that talks.
Write the tour guide's speech in a museum of bad ideas.
Write what the cereal box mascot says when he's off-duty.
Write a magic spell that does something useless.
Write a magic spell to get out of chores.
Write the instructions for a very complicated sandwich.
Write the label on a bottle of potion that you shouldn't drink.
Write the welcome speech for the first day of clown college.
Write a message a pigeon delivers.
Write what the bird says to the scarecrow.
Write the rules for a family road trip.
Write what you'd say if you met your favorite celebrity.
Write the fan mail you'd send to a vegetable.
Write the review of a summer camp for monsters.
Write what an old pirate tells the young pirates.
Write the instructions for a talking toaster.
Write the slogan for a spa for hippos.
Write what the referee says when nobody follows the rules.
Write the speech a turkey gives to the other turkeys in November.
Write the reason the chicken really crossed the road.
Write the announcement that the cafeteria is serving mystery meat.
Write an inspiring quote for the wall of a gym.
Write the menu at a restaurant where everything is wrong.
Write the speech at the Grand Opening of a toilet.
Write what you'd tell an alien about humans.
Write the diary entry of a dog on bath day.
Write the diary entry of a teenager's phone.
Write a lullaby for a baby dragon.
Write the scariest thing a babysitter could say.
Write the most relaxing thing a babysitter could say.
Write the rules of the floor is lava.
Write the text you send when you're running really, really late.
Write a sign for a garage sale that's a little too honest.
Write the commercial for a car that drives itself... badly.
Write the welcome speech of the world's least helpful tour guide.
Write the label for a brand of water that's somehow fancy.
Write the slogan for a sock that's somehow smart.
Write the rules a cat has for its humans.
Write the excuse a dog gives for eating the homework.
Write the instructions for surviving a family holiday.
Write the motivational speech you give your houseplants.
Write the description of a new holiday.
Write the warning a time traveler gives you.
Write what's written on the back of the Declaration of Independence.
Write a note that would make your teacher cry happy tears.
Write the sign outside a lemonade stand run by a lemon.
Write the trailer for a movie about your life.
Write a news report about a cow that learned to drive.
Write what the vending machine says when it eats your money.
Write a letter from the sock monster under your bed.
Write the last text a dinosaur sent before the meteor.
Write the cheer for a team that never wins.
Write the theme song for a sitcom about your family.
Write the advice you'd give to a brand-new parent.
Write the secret behind the Mona Lisa's smile.
Write the slogan for a hairdresser for bald people.
Write the motivational quote of a tired mom.
`;

  const api = { PROMPTS: PROMPTS.split('\n').map((s) => s.trim()).filter(Boolean) };
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.CIO_PROMPTS = api;
})(typeof window !== 'undefined' ? window : globalThis);
