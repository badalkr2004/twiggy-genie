const CUISINE_IMAGES: Record<string, string> = {
  Biryani: '/images/biryani.jpg',
  'North Indian': '/images/north-indian.jpg',
  'South Indian': '/images/south-indian.jpg',
  Chinese: '/images/chinese.jpg',
  'Street Food': '/images/street-food.jpg',
  Seafood: '/images/seafood.jpg',
  Healthy: '/images/healthy.jpg',
  Desserts: '/images/desserts.jpg',
};

const DISH_KEYWORD_IMAGES: [RegExp, string][] = [
  [/biryani|jeera rice|pulao/i, '/images/biryani.jpg'],
  [/dosa|idli|vada|upma|lemon rice|chettinad/i, '/images/south-indian.jpg'],
  [/noodles|fried rice|manchurian|chilli paneer|kung pao|schezwan/i, '/images/chinese.jpg'],
  [/prawn|fish|crab|coastal/i, '/images/seafood.jpg'],
  [/pav bhaji|pani puri|bhel|dabeli|vada pav|kathi roll/i, '/images/street-food.jpg'],
  [/brownie|gulab jamun|rasmalai|custard|chikki/i, '/images/desserts.jpg'],
  [/salad|quinoa|millet|sprouts|grilled chicken bowl/i, '/images/healthy.jpg'],
  [/paneer|dal|paratha|butter chicken|chole|rogan josh|thali/i, '/images/north-indian.jpg'],
];

export function restaurantImageUrl(cuisine: string): string {
  return CUISINE_IMAGES[cuisine] ?? '/images/north-indian.jpg';
}

export function dishImageUrl(name: string, cuisine?: string): string {
  for (const [pattern, url] of DISH_KEYWORD_IMAGES) {
    if (pattern.test(name)) return url;
  }
  return cuisine ? restaurantImageUrl(cuisine) : '/images/north-indian.jpg';
}
