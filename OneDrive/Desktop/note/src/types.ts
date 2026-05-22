export interface Product {
  id: string;
  title: string;
  category: string;
  price: number;
  images: string[];
  collection: string;
  description: string;
  details: string[];
  sizeAvailability: string[];
}

export interface CartItem {
  product: Product;
  quantity: number;
  selectedSize: string;
}

export type ActiveView = 'home' | 'product-details' | 'cart' | 'archive' | 'story';
