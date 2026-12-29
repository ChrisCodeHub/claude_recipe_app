/** A photo to draw: its shape, and the colours of the food in it. */
export type SamplePhoto = {
  shape: 'landscape' | 'portrait' | 'square' | 'wide';
  background: string;
  food: string;
  pieces: string[];
};

export type SampleRecipe = {
  title: string;
  servings?: number;
  prepMinutes?: number;
  cookMinutes?: number;
  /** One per line, as typed in the form. */
  ingredients: string;
  /** One per line. */
  steps: string;
  tags: string[];
  photo?: SamplePhoto;
};

/** Ordinary recipes mixed with awkward ones, to test how the page copes. */
export const SAMPLE_RECIPES: SampleRecipe[] = [
  {
    title: 'Leek and potato soup',
    servings: 4,
    prepMinutes: 15,
    cookMinutes: 30,
    ingredients: `3 leeks
500 g potatoes
1 onion
50 g butter
1 l vegetable stock
100 ml double cream
salt to taste`,
    steps: `Slice the leeks, and dice the potatoes and onion.
Soften everything in the butter for 10 minutes with the lid on.
Add the stock and simmer for 20 minutes.
Blend until smooth, then stir in the cream.`,
    tags: ['soup', 'vegetarian', 'winter'],
    photo: {
      shape: 'landscape',
      background: '#6d7f8c',
      food: '#cfd8a0',
      pieces: ['#7fa650', '#f4f1dc', '#a9c26b'],
    },
  },
  {
    title: 'Dal',
    servings: 4,
    prepMinutes: 5,
    cookMinutes: 35,
    ingredients: `250 g red lentils
1 tsp turmeric
2 tsp cumin seeds
3 cloves garlic
2 tbsp of ghee
1 lemon`,
    steps: `Simmer the lentils and turmeric in 1 litre of water until soft.
Fry the cumin and garlic in the ghee until golden.
Pour over the lentils and squeeze in the lemon.`,
    tags: ['vegetarian', 'quick', 'curry'],
    photo: {
      shape: 'square',
      background: '#4b3832',
      food: '#e0a526',
      pieces: ['#c4761b', '#5f8a3a', '#f3cf6d'],
    },
  },
  {
    title: 'Toast',
    ingredients: `2 slices bread`,
    steps: `Toast the bread.`,
    tags: [],
  },
  {
    title: 'Sunday roast chicken',
    servings: 6,
    prepMinutes: 20,
    cookMinutes: 90,
    ingredients: `1.8 kg whole chicken
1 lemon
50 g soft butter
4 sprigs thyme
1 bulb garlic
2 onions
salt and pepper`,
    steps: `Heat the oven to 200°C.
Rub the chicken with the butter, and season well.
Put the lemon, thyme and garlic inside, and sit the chicken on the onions.
Roast for 90 minutes, or until the juices run clear.
Rest for 20 minutes before carving.`,
    tags: ['chicken', 'roast', 'sunday'],
    photo: {
      shape: 'landscape',
      background: '#8a6f55',
      food: '#c98a3c',
      pieces: ['#a8612a', '#e7bd6a', '#6f8f45'],
    },
  },
  {
    title:
      'Slow-braised beef short ribs in red wine and star anise with celeriac and horseradish mash, roasted heritage carrots, crispy shallots and a parsley and orange crumb',
    servings: 6,
    prepMinutes: 45,
    cookMinutes: 240,
    ingredients: `2 kg beef short ribs
750 ml red wine
500 ml beef stock
2 star anise
1 celeriac
500 g floury potatoes
2 tbsp horseradish sauce
2-3 carrots each
4 shallots
50 g breadcrumbs
1 orange`,
    steps: `Brown the ribs well on all sides.
Add the wine, stock and star anise, and braise at 150°C for 4 hours.
Roast the carrots for the last 40 minutes.
Boil and mash the celeriac and potatoes, then stir in the horseradish.
Fry the shallots until crisp, and toast the breadcrumbs with the orange zest.
Reduce the sauce and serve everything together.`,
    tags: ['beef', 'slow cooked', 'winter', 'dinner party'],
    photo: {
      shape: 'wide',
      background: '#3c3a3a',
      food: '#6b3a26',
      pieces: ['#e58a34', '#efe3c2', '#8f2f2a', '#5d7d3a'],
    },
  },
  {
    title: 'Overnight oats',
    servings: 1,
    prepMinutes: 5,
    cookMinutes: 0,
    ingredients: `50 g rolled oats
150 ml milk
2 tbsp yoghurt
1 tsp honey
a handful of berries`,
    steps: `Stir everything except the berries together in a jar.
Chill overnight.
Top with the berries.`,
    tags: ['breakfast', 'quick', 'vegetarian'],
    photo: {
      shape: 'portrait',
      background: '#d9c7b8',
      food: '#f1e6d2',
      pieces: ['#5a4a8a', '#c0304a', '#d8b98c'],
    },
  },
  {
    title: 'Crème brûlée',
    servings: 4,
    prepMinutes: 20,
    cookMinutes: 40,
    ingredients: `400 ml double cream
100 ml whole milk
1 vanilla pod
5 egg yolks
75 g caster sugar
4 tbsp demerara sugar`,
    steps: `Heat the cream, milk and vanilla until just steaming.
Whisk the yolks with the caster sugar, then slowly whisk in the cream.
Strain into ramekins and bake in a water bath at 140°C for 40 minutes.
Chill for at least 4 hours.
Sprinkle with demerara sugar and caramelise with a blowtorch.`,
    tags: ['dessert', 'french', 'dinner party'],
    photo: {
      shape: 'landscape',
      background: '#ece6df',
      food: '#e6b04a',
      pieces: ['#b8691c', '#8a4413', '#f0cf7d'],
    },
  },
  {
    title: 'Massaman curry from scratch',
    servings: 6,
    prepMinutes: 50,
    cookMinutes: 150,
    ingredients: `1 kg beef shin
400 ml coconut milk
200 ml coconut cream
500 g waxy potatoes
2 onions
100 g roasted peanuts
3 tbsp fish sauce
3 tbsp tamarind paste
2 tbsp palm sugar
2 tbsp vegetable oil
10 dried red chillies
6 cloves garlic
3 shallots
2 stalks lemongrass
30 g galangal
1 tbsp coriander seeds
2 tsp cumin seeds
1/2 tsp cloves
8 cardamom pods
2 cinnamon sticks
2 star anise
½ nutmeg
1 tsp white peppercorns
1 tsp shrimp paste
4 bay leaves`,
    steps: `Soak the chillies in hot water for 20 minutes.
Toast the coriander, cumin, cloves, cardamom and peppercorns until fragrant.
Grind the toasted spices to a powder with the nutmeg.
Char the garlic and shallots in a dry pan.
Pound the lemongrass and galangal until fibrous.
Add the chillies, garlic and shallots, and pound to a paste.
Mix in the ground spices and shrimp paste.
Cut the beef into large pieces.
Fry the coconut cream until the oil separates.
Add the paste and fry for 5 minutes.
Stir in the beef until it is coated.
Add the coconut milk, cinnamon, star anise and bay leaves.
Cover and simmer for 90 minutes.
Add the potatoes and onions, and cook for another 30 minutes.
Season with the fish sauce, tamarind and palm sugar.
Scatter with the peanuts and serve with rice.`,
    tags: ['curry', 'beef', 'thai', 'weekend project'],
    photo: {
      shape: 'landscape',
      background: '#2f4a4a',
      food: '#b5651d',
      pieces: ['#e8c98f', '#7a3b12', '#d94f2b', '#4f7a3a'],
    },
  },
  {
    title: 'Banana bread',
    servings: 10,
    prepMinutes: 15,
    cookMinutes: 60,
    ingredients: `3 ripe bananas
225 g self-raising flour
150 g light brown sugar
100 g melted butter
2 eggs
1 tsp cinnamon
50 g walnuts`,
    steps: `Heat the oven to 180°C and line a loaf tin.
Mash the bananas, then beat in the butter, sugar and eggs.
Fold in the flour, cinnamon and walnuts.
Bake for an hour, or until a skewer comes out clean.`,
    tags: ['baking', 'vegetarian'],
    photo: {
      shape: 'landscape',
      background: '#c9b79c',
      food: '#a5682a',
      pieces: ['#6e3f16', '#e6c98a', '#8a5423'],
    },
  },
  {
    title: 'Jalapeño & lime "slaw" (50% less mayo)',
    servings: 4,
    prepMinutes: 15,
    ingredients: `½ white cabbage
2 carrots
1 jalapeño
2 limes
2 tbsp mayonnaise
1 tbsp yoghurt`,
    steps: `Shred the cabbage and carrots, and finely slice the jalapeño.
Whisk the lime juice, mayonnaise and yoghurt.
Toss together and season.`,
    tags: ['side', 'quick', 'vegetarian', 'summer'],
  },
  {
    title: 'Fish finger sandwich',
    servings: 1,
    prepMinutes: 5,
    cookMinutes: 15,
    ingredients: `4 fish fingers
2 slices white bread
1 tbsp tartare sauce
a few lettuce leaves`,
    steps: `Cook the fish fingers until crisp.
Spread the bread with the sauce, then add the lettuce and fish fingers.`,
    tags: ['quick', 'fish', 'lunch'],
    photo: {
      shape: 'square',
      background: '#7fa6b8',
      food: '#f3ead6',
      pieces: ['#d9902f', '#86b049', '#c97a1f'],
    },
  },
  {
    title: 'Pulled pork shoulder',
    servings: 12,
    prepMinutes: 30,
    cookMinutes: 1080,
    ingredients: `3.5 kg pork shoulder
3 tbsp smoked paprika
2 tbsp soft brown sugar
1 tbsp mustard powder
1 tbsp fine salt
200 ml cider vinegar
12 soft rolls`,
    steps: `Mix the paprika, sugar, mustard and salt, and rub all over the pork. Leave overnight.
Roast at 220°C for 30 minutes, then turn the oven down to 100°C.
Cover and cook for about 18 hours, until it falls apart.
Shred with two forks and stir in the vinegar and juices.
Pile into the rolls.`,
    tags: ['pork', 'slow cooked', 'barbecue', 'party'],
    photo: {
      shape: 'landscape',
      background: '#59463a',
      food: '#a04a22',
      pieces: ['#d07a3a', '#6b2d14', '#e8b36a'],
    },
  },
  {
    title: 'Gran’s Yorkshire puddings',
    servings: 8,
    ingredients: `140 g plain flour
4 eggs
200 ml milk
beef dripping`,
    steps: `Beat the flour and eggs until smooth, then slowly add the milk.
Rest the batter for 30 minutes.
Get the dripping smoking hot in a 230°C oven.
Pour in the batter and bake for 20 minutes. Don’t open the door!`,
    tags: ['side', 'roast', 'sunday'],
  },
  {
    title: 'Greek salad',
    servings: 2,
    prepMinutes: 10,
    cookMinutes: 0,
    ingredients: `4 ripe tomatoes
1 cucumber
1/2 red onion
200 g feta
a handful of kalamata olives
3 tbsp olive oil
1 tsp dried oregano`,
    steps: `Cut the tomatoes and cucumber into chunks, and slice the onion.
Top with the olives and the whole piece of feta.
Pour over the oil and sprinkle with oregano.`,
    tags: ['salad', 'vegetarian', 'quick', 'summer'],
    photo: {
      shape: 'portrait',
      background: '#e8eef2',
      food: '#8fbf5a',
      pieces: ['#d63a2f', '#ffffff', '#3d2b4a', '#b5468b'],
    },
  },
  {
    title: 'Everyday sourdough',
    servings: 12,
    prepMinutes: 60,
    cookMinutes: 45,
    ingredients: `500 g strong white flour
350 g water
100 g active starter
10 g salt`,
    steps: `Mix the flour and water, and leave for an hour.
Add the starter and salt. This is the stage where most people go wrong, so take your time: wet your hands, pinch the salt right through the dough, then stretch one side up and fold it over the middle, turning the bowl a quarter each time. Repeat until it stops feeling gritty. It will look like a sticky mess to begin with, and that is completely fine. Cover it and come back every half an hour to do another set of folds, four sets in all, and by the end it should feel smooth, airy and a little bit wobbly. If the kitchen is cold, give it longer; if it is very warm, start checking it after three hours.
Shape, and chill overnight in a floured basket.
Bake in a very hot lidded pot for 25 minutes, then 20 minutes with the lid off.`,
    tags: ['baking', 'bread', 'vegan', 'weekend project'],
    photo: {
      shape: 'landscape',
      background: '#4a4f57',
      food: '#b97c3b',
      pieces: ['#e9cfa0', '#7d4a1c', '#d8a764'],
    },
  },
  {
    title: 'Spaghetti carbonara',
    servings: 2,
    prepMinutes: 5,
    cookMinutes: 15,
    ingredients: `200 g spaghetti
100 g guanciale
3 egg yolks
1 egg
50 g pecorino
black pepper`,
    steps: `Fry the guanciale slowly until crisp.
Beat the eggs with the cheese and plenty of pepper.
Toss the hot pasta with the guanciale off the heat, then the egg mixture, loosening it with pasta water.`,
    tags: ['pasta', 'quick', 'italian'],
    photo: {
      shape: 'square',
      background: '#5c6b5a',
      food: '#f0d78a',
      pieces: ['#e6c25c', '#b5533a', '#3b3b3b', '#fbeec0'],
    },
  },
  {
    title: 'Donaudampfschifffahrtsgesellschaftskapitänsgulasch',
    servings: 4,
    prepMinutes: 20,
    cookMinutes: 120,
    ingredients: `800 g stewing beef
4 onions
3 tbsp sweet paprika
1 tsp caraway seeds
500 ml beef stock
2 tbsp tomato purée`,
    steps: `Brown the beef, then soften the onions in the same pot.
Stir in the paprika, caraway and tomato purée.
Add the stock and simmer for 2 hours.`,
    tags: ['beef', 'slow cooked', 'german'],
  },
  {
    title: 'American-style buttermilk pancakes',
    servings: 4,
    prepMinutes: 10,
    cookMinutes: 20,
    ingredients: `2 cups flour
2 cups buttermilk
2 eggs
1 oz melted butter
2 tsp baking powder
maple syrup, to serve`,
    steps: `Whisk everything except the syrup into a thick, slightly lumpy batter.
Fry in small rounds until bubbles appear, then flip.
Stack them up and pour over the syrup.`,
    tags: ['breakfast', 'vegetarian', 'weekend'],
    photo: {
      shape: 'portrait',
      background: '#a9c0c9',
      food: '#d99a44',
      pieces: ['#8a4b14', '#f6e0a6', '#c02f45'],
    },
  },
  {
    title: 'Roasted vegetable traybake',
    servings: 4,
    prepMinutes: 15,
    cookMinutes: 45,
    ingredients: `2 red peppers
2 courgettes
1 aubergine
2 red onions
400 g tin chickpeas
3 tbsp olive oil
2 tsp za’atar`,
    steps: `Cut the vegetables into large chunks.
Toss with the oil and za’atar on a large tray.
Roast at 200°C for 30 minutes, add the chickpeas, then roast for 15 more.`,
    tags: [
      'vegan',
      'vegetarian',
      'dairy free',
      'gluten free',
      'nut free',
      'one tray',
      'budget',
      'batch cooking',
      'summer',
      'weeknight',
      'high fibre',
      'suitable for freezing in small portions',
    ],
    photo: {
      shape: 'wide',
      background: '#7a7f86',
      food: '#c8553d',
      pieces: ['#e2b33c', '#5c8a3a', '#6b3a6e', '#e8d3a2'],
    },
  },
  {
    title: 'Leftover fried rice',
    ingredients: `whatever vegetables need using up
cold cooked rice
2 eggs
soy sauce`,
    steps: `Stir-fry the vegetables on a high heat.
Add the rice, then push it to one side and scramble the eggs.
Mix together with plenty of soy sauce.`,
    tags: [],
  },
  {
    title: 'Salmon with dill and new potatoes',
    servings: 2,
    prepMinutes: 10,
    cookMinutes: 25,
    ingredients: `2 salmon fillets
300 g new potatoes
100 g green beans
3 tbsp crème fraîche
1 tbsp chopped dill
½ lemon`,
    steps: `Boil the potatoes for 15 minutes, adding the beans for the last 4.
Fry the salmon skin side down for 6 minutes, then turn for 2 more.
Mix the crème fraîche, dill and lemon, and spoon over.`,
    tags: ['fish', 'weeknight', 'gluten free'],
    photo: {
      shape: 'landscape',
      background: '#b9c7cf',
      food: '#f08a65',
      pieces: ['#5f8f3f', '#f1e2ae', '#fbd2c0'],
    },
  },
  {
    title: 'Classic Victoria sponge',
    servings: 10,
    prepMinutes: 25,
    cookMinutes: 25,
    ingredients: `225 g soft butter
225 g caster sugar
4 eggs
225 g self-raising flour
2 tbsp milk
150 g strawberry jam
200 ml whipping cream`,
    steps: `Heat the oven to 180°C and line two 20 cm tins.
Beat the butter and sugar until pale, then add the eggs one at a time.
Fold in the flour and milk.
Bake for 25 minutes and cool completely.
Sandwich with the jam and whipped cream.`,
    tags: ['baking', 'cake', 'party'],
    photo: {
      shape: 'square',
      background: '#d8b7c0',
      food: '#f0cc84',
      pieces: ['#c62a3f', '#fff6ea', '#e2a94f'],
    },
  },
  {
    title: 'Hummus',
    prepMinutes: 10,
    ingredients: `400 g tin chickpeas
3 tbsp tahini
1 lemon
1 clove garlic
2 tbsp olive oil`,
    steps: `Blend everything with a splash of iced water until very smooth.`,
    tags: ['vegan', 'snack', 'quick'],
  },
  {
    title: 'Mushroom risotto',
    servings: 4,
    prepMinutes: 10,
    cookMinutes: 35,
    ingredients: `300 g arborio rice
250 g chestnut mushrooms
20 g dried porcini
1 onion
150 ml white wine
1.2 l hot vegetable stock
60 g parmesan
30 g butter`,
    steps: `Soak the porcini in a little of the hot stock.
Fry the mushrooms until golden and set aside.
Soften the onion, stir in the rice, then add the wine.
Add the stock a ladle at a time, stirring, for about 20 minutes.
Beat in the butter, parmesan and mushrooms.`,
    tags: ['italian', 'vegetarian', 'weeknight'],
    photo: {
      shape: 'landscape',
      background: '#54473f',
      food: '#e4d3aa',
      pieces: ['#8b6a4a', '#5f4630', '#6f9148'],
    },
  },
  {
    title: 'Mulled apple juice',
    servings: 8,
    prepMinutes: 5,
    cookMinutes: 20,
    ingredients: `1.5 l cloudy apple juice
1 orange
2 cinnamon sticks
5 cloves
1 tbsp honey`,
    steps: `Warm everything gently for 20 minutes without boiling.
Strain into mugs.`,
    tags: ['drink', 'winter', 'party'],
  },
  {
    title: 'Shakshuka',
    servings: 2,
    prepMinutes: 10,
    cookMinutes: 25,
    ingredients: `1 tbsp olive oil
1 onion
1 red pepper
2 tsp cumin
1 tsp paprika
400 g tin tomatoes
4 eggs
a small bunch of coriander`,
    steps: `Soften the onion and pepper in the oil, then add the spices.
Tip in the tomatoes and simmer for 10 minutes.
Make four wells, crack in the eggs and cover until just set.
Scatter with coriander.`,
    tags: ['breakfast', 'vegetarian', 'brunch'],
    photo: {
      shape: 'square',
      background: '#2e2e33',
      food: '#c23b22',
      pieces: ['#ffffff', '#f2b632', '#4f8a3c', '#e0633a'],
    },
  },
  {
    title: 'Emergency chocolate mug cake',
    servings: 1,
    prepMinutes: 2,
    cookMinutes: 1,
    ingredients: `4 tbsp self-raising flour
4 tbsp sugar
2 tbsp cocoa
1 egg
3 tbsp milk
3 tbsp vegetable oil`,
    steps: `Mix everything in your largest mug.
Microwave for about a minute, until just set.`,
    tags: [],
  },
  {
    title: 'Chicken stock',
    servings: 6,
    cookMinutes: 180,
    ingredients: `1 roast chicken carcass
2 carrots
2 sticks celery
1 onion
a few peppercorns`,
    steps: `Cover everything with cold water.
Simmer very gently for 3 hours, skimming now and then.
Strain and chill.`,
    tags: ['chicken', 'batch cooking', 'basics'],
  },
  {
    title: 'Lemon drizzle cake',
    servings: 8,
    prepMinutes: 15,
    cookMinutes: 45,
    ingredients: `175 g soft butter
175 g caster sugar
3 eggs
175 g self-raising flour
2 lemons
100 g icing sugar`,
    steps: `Beat the butter, sugar, eggs, flour and the zest of both lemons.
Bake in a loaf tin at 170°C for 45 minutes.
Mix the lemon juice and icing sugar, and pour over while still warm.`,
    tags: ['baking', 'cake', 'vegetarian'],
    photo: {
      shape: 'wide',
      background: '#9fb8a0',
      food: '#f2cf58',
      pieces: ['#fffbe8', '#d99f2b', '#f8e58c'],
    },
  },
  {
    title: 'Weeknight chilli',
    servings: 6,
    prepMinutes: 15,
    cookMinutes: 60,
    ingredients: `500 g beef mince
2 onions
3 cloves garlic
2 tsp ground cumin
1-2 tsp chilli powder
2 tins chopped tomatoes
1 tin kidney beans
1 square dark chocolate`,
    steps: `Brown the mince, then add the onions and garlic.
Stir in the spices, then the tomatoes, and simmer for 45 minutes.
Add the beans and chocolate, and cook for 15 minutes more.`,
    tags: ['beef', 'weeknight', 'batch cooking', 'budget'],
    photo: {
      shape: 'landscape',
      background: '#d0b48a',
      food: '#8e2f1c',
      pieces: ['#5a1d12', '#c8502e', '#f5efe0', '#5c8d3e'],
    },
  },
];
