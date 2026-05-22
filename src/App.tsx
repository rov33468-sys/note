import { useState, useEffect, useRef } from 'react';
import { 
  ShoppingBag, 
  Search, 
  Menu, 
  X, 
  Plus, 
  Minus, 
  Heart, 
  ArrowRight, 
  Lock, 
  Truck, 
  Sparkles, 
  ArrowLeft,
  ChevronDown,
  ChevronUp
} from 'lucide-react';
import { products as initialProducts, editorialStories as initialStories } from './data';
import { Product, CartItem, ActiveView } from './types';

// Anonymous Session ID generation/load
const getSessionId = () => {
  let id = localStorage.getItem('n0te_session_id');
  if (!id) {
    id = 'session-' + Math.random().toString(36).substring(2, 15) + Math.random().toString(36).substring(2, 15);
    localStorage.setItem('n0te_session_id', id);
  }
  return id;
};
const sessionId = getSessionId();

// Safe initialization of Gemini API
// It retrieves VITE_GEMINI_API_KEY from environment or localStorage for easy user setting.
const getApiKey = () => {
  return import.meta.env.VITE_GEMINI_API_KEY || localStorage.getItem('GEMINI_API_KEY') || '';
};

export default function App() {
  // Database States loaded from APIs
  const [products, setProducts] = useState<Product[]>(initialProducts);
  const [editorialStories, setEditorialStories] = useState<typeof initialStories>(initialStories);

  // Views and Navigation
  const [activeView, setActiveView] = useState<ActiveView>('home');
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);
  
  // Shopping Cart & Archive (Wishlist) States
  const [cart, setCart] = useState<CartItem[]>(() => {
    const saved = localStorage.getItem('n0te_cart');
    return saved ? JSON.parse(saved) : [
      // Initialize with default items from the design screens for display
      { product: initialProducts.find(p => p.id === 'architectural-overcoat') || initialProducts[6], quantity: 1, selectedSize: '48' },
      { product: initialProducts.find(p => p.id === 'rigid-raw-denim-v2') || initialProducts[7], quantity: 1, selectedSize: '32' }
    ];
  });
  
  const [archiveIds, setArchiveIds] = useState<string[]>(() => {
    const saved = localStorage.getItem('n0te_archive');
    return saved ? JSON.parse(saved) : ['staged-wool-coat'];
  });

  // Search & Filter State
  const [searchQuery, setSearchQuery] = useState('');
  const [searchOpen, setSearchOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  
  // UI Interactions
  const [toasts, setToasts] = useState<string[]>([]);
  const [selectedSize, setSelectedSize] = useState<string>('');
  const [checkoutModalOpen, setCheckoutModalOpen] = useState(false);
  const [checkoutState, setCheckoutState] = useState<'idle' | 'submitting' | 'success' | 'error'>('idle');
  const [checkoutError, setCheckoutError] = useState('');
  const [placedOrder, setPlacedOrder] = useState<any>(null);
  const [checkoutProcessingStep, setCheckoutProcessingStep] = useState(0);

  // Checkout form controlled fields
  const [checkoutEmail, setCheckoutEmail] = useState('');
  const [checkoutAddress, setCheckoutAddress] = useState('');
  const [checkoutCity, setCheckoutCity] = useState('');
  const [checkoutZip, setCheckoutZip] = useState('');
  const [checkoutCardNumber, setCheckoutCardNumber] = useState('');
  const [checkoutExpiry, setCheckoutExpiry] = useState('');
  const [checkoutCvc, setCheckoutCvc] = useState('');

  const [openAccordions, setOpenAccordions] = useState<{ [key: string]: boolean }>({
    description: true,
    details: false
  });

  // AI Stylist State
  const [stylistOpen, setStylistOpen] = useState(false);
  const [stylistQuery, setStylistQuery] = useState('');
  const [stylistHistory, setStylistHistory] = useState<Array<{ sender: 'user' | 'ai', text: string }>>([
    { sender: 'ai', text: 'Welcome to the N0TE Archive Stylist. How can I help you style or select garments from our Edition 004 archive?' }
  ]);
  const [isStylistLoading, setIsStylistLoading] = useState(false);
  const [localApiKey, setLocalApiKey] = useState(getApiKey());

  // Scroll parallax reference
  const heroImgRef = useRef<HTMLImageElement>(null);

  // Load initial values from database on mount
  useEffect(() => {
    // 1. Fetch products
    fetch('/api/products')
      .then(res => res.json())
      .then(data => {
        if (Array.isArray(data) && data.length > 0) {
          setProducts(data);
        }
      })
      .catch(err => console.error('Failed to load products from backend database:', err));

    // 2. Fetch stories
    fetch('/api/stories')
      .then(res => res.json())
      .then(data => {
        if (Array.isArray(data) && data.length > 0) {
          setEditorialStories(data);
        }
      })
      .catch(err => console.error('Failed to load stories from backend database:', err));

    // 3. Fetch cart
    fetch(`/api/cart?sessionId=${sessionId}`)
      .then(res => res.json())
      .then(data => {
        if (Array.isArray(data)) {
          setCart(data);
        }
      })
      .catch(err => console.error('Failed to load cart from backend database:', err));

    // 4. Fetch archive
    fetch(`/api/archive?sessionId=${sessionId}`)
      .then(res => res.json())
      .then(data => {
        if (Array.isArray(data)) {
          setArchiveIds(data);
        }
      })
      .catch(err => console.error('Failed to load archive from backend database:', err));
  }, []);

  // Sync state to local storage
  useEffect(() => {
    localStorage.setItem('n0te_cart', JSON.stringify(cart));
  }, [cart]);

  useEffect(() => {
    localStorage.setItem('n0te_archive', JSON.stringify(archiveIds));
  }, [archiveIds]);

  // Toast notification trigger
  const addToast = (message: string) => {
    setToasts(prev => [...prev, message]);
    setTimeout(() => {
      setToasts(prev => prev.slice(1));
    }, 3000);
  };

  // Parallax Scroll Effect
  useEffect(() => {
    const handleScroll = () => {
      if (heroImgRef.current) {
        const scrollY = window.scrollY;
        // subtle translate y scaling down
        heroImgRef.current.style.transform = `translateY(${scrollY * 0.3}px) scale(1.1)`;
      }
    };
    window.addEventListener('scroll', handleScroll);
    return () => window.removeEventListener('scroll', handleScroll);
  }, [activeView]);

  // Add to Shopping Bag
  const addToCart = (product: Product, size: string) => {
    if (!size) {
      addToast('Please select a size');
      return;
    }
    setCart(prev => {
      const existing = prev.find(item => item.product.id === product.id && item.selectedSize === size);
      if (existing) {
        return prev.map(item => 
          (item.product.id === product.id && item.selectedSize === size)
            ? { ...item, quantity: item.quantity + 1 }
            : item
        );
      }
      return [...prev, { product, quantity: 1, selectedSize: size }];
    });
    addToast(`${product.title} (${size}) added to bag`);

    // Sync to backend database
    fetch('/api/cart', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ sessionId, productId: product.id, selectedSize: size, quantity: 1 })
    }).catch(err => console.error('Failed to sync cart add:', err));
  };

  // Adjust Cart Quantity
  const updateQuantity = (productId: string, size: string, delta: number) => {
    setCart(prev => prev.map(item => {
      if (item.product.id === productId && item.selectedSize === size) {
        const newQty = item.quantity + delta;
        return newQty > 0 ? { ...item, quantity: newQty } : item;
      }
      return item;
    }).filter(item => item.quantity > 0));

    // Sync to backend database
    fetch('/api/cart', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ sessionId, productId, selectedSize: size, delta })
    }).catch(err => console.error('Failed to sync quantity update:', err));
  };

  // Remove from Cart
  const removeFromCart = (productId: string, size: string) => {
    setCart(prev => prev.filter(item => !(item.product.id === productId && item.selectedSize === size)));
    addToast('Item removed from bag');

    // Sync to backend database
    fetch('/api/cart', {
      method: 'DELETE',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ sessionId, productId, selectedSize: size })
    }).catch(err => console.error('Failed to sync cart removal:', err));
  };

  // Toggle Archive (Wishlist)
  const toggleArchive = (productId: string) => {
    const isArchived = archiveIds.includes(productId);
    if (isArchived) {
      setArchiveIds(prev => prev.filter(id => id !== productId));
      addToast('Removed from archive');
    } else {
      setArchiveIds(prev => [...prev, productId]);
      addToast('Added to archive catalog');
    }

    // Sync to backend database
    fetch('/api/archive', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ sessionId, productId })
    }).catch(err => console.error('Failed to sync archive toggle:', err));
  };

  // Submit Checkout order and simulated payment gateway processing
  const handleCheckoutSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setCheckoutError('');
    setCheckoutState('submitting');
    setCheckoutProcessingStep(0);

    // Simple visual loading sequence intervals
    const interval0 = setTimeout(() => setCheckoutProcessingStep(1), 700);
    const interval1 = setTimeout(() => setCheckoutProcessingStep(2), 1400);

    try {
      const response = await fetch('/api/checkout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          sessionId,
          email: checkoutEmail,
          shippingAddress: checkoutAddress,
          city: checkoutCity,
          postalCode: checkoutZip,
          paymentDetails: {
            cardNumber: checkoutCardNumber,
            expiry: checkoutExpiry,
            cvc: checkoutCvc
          }
        })
      });

      const data = await response.json();

      // Clear the processing simulation timers
      clearTimeout(interval0);
      clearTimeout(interval1);

      // Introduce a tiny extra delay so transitions feel premium and not jerky
      await new Promise(r => setTimeout(r, 1800));

      if (response.ok && data.success) {
        // Hydrate order details with full products for receipt presentation
        const orderRes = await fetch(`/api/orders/${data.order.id}`);
        const orderData = await orderRes.json();

        setPlacedOrder(orderData);
        setCheckoutState('success');
        setCart([]); // Clear cart locally
        addToast('Checkout secure authorization completed.');
      } else {
        setCheckoutError(data.error || 'Payment gateway refused credentials.');
        setCheckoutState('error');
      }
    } catch (err) {
      clearTimeout(interval0);
      clearTimeout(interval1);
      setCheckoutError('Connection lost with gateway authorization server.');
      setCheckoutState('error');
    }
  };

  // Smart AI Styling responder using Gemini API (if available) or smart rules
  const handleStylistSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!stylistQuery.trim()) return;

    const userMessage = stylistQuery;
    setStylistHistory(prev => [...prev, { sender: 'user', text: userMessage }]);
    setStylistQuery('');
    setIsStylistLoading(true);

    const activeApiKey = getApiKey();
    
    try {
      const response = await fetch('/api/stylist', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({ message: userMessage, apiKey: activeApiKey })
      });
      const data = await response.json();
      const responseText = data.response || "Unable to formulate a response.";
      setStylistHistory(prev => [...prev, { sender: 'ai', text: responseText }]);
    } catch (error) {
      setStylistHistory(prev => [...prev, { sender: 'ai', text: 'Error connecting to styling server.' }]);
    }
    setIsStylistLoading(false);
  };

  // Cart calculations
  const subtotal = cart.reduce((sum, item) => sum + (item.product.price * item.quantity), 0);
  const isFreeShipping = subtotal >= 500;
  const total = subtotal;

  // Filtered products for search
  const filteredProducts = products.filter(p => 
    p.title.toLowerCase().includes(searchQuery.toLowerCase()) || 
    p.category.toLowerCase().includes(searchQuery.toLowerCase()) ||
    p.description.toLowerCase().includes(searchQuery.toLowerCase())
  );

  return (
    <div className="min-h-screen flex flex-col justify-between selection:bg-[#1b1b1b] selection:text-[#ffffff]">
      
      {/* Toast Notification Container */}
      <div className="fixed top-24 right-margin-page z-50 flex flex-col gap-2 pointer-events-none">
        {toasts.map((toast, idx) => (
          <div 
            key={idx} 
            className="bg-black text-white text-xs font-mono uppercase tracking-widest px-6 py-4 border border-outline-variant/30 flex items-center gap-3 animate-fade-in shadow-md pointer-events-auto"
          >
            <Sparkles className="w-4 h-4 text-white" />
            <span>{toast}</span>
          </div>
        ))}
      </div>

      {/* Top Pinned Navigation Bar */}
      <header className="fixed top-0 w-full z-40 bg-surface/80 backdrop-blur-md border-b border-outline-variant/30 flex justify-between items-center px-margin-page py-5 transition-all">
        <div className="flex items-center gap-5">
          <button 
            onClick={() => setMobileMenuOpen(true)} 
            className="md:hidden text-primary hover:opacity-75 transition-opacity"
          >
            <Menu className="w-5 h-5" />
          </button>
          <button 
            onClick={() => { setActiveView('home'); setSelectedProduct(null); }}
            className="font-display-xl text-2xl md:text-3xl tracking-tighter text-primary font-bold hover:opacity-75 transition-opacity leading-none"
          >
            N0TE
          </button>
        </div>
        
        {/* Desktop Links */}
        <nav className="hidden md:flex items-center gap-8">
          <button 
            onClick={() => { setActiveView('home'); setSelectedProduct(null); }}
            className={`font-label-xs text-xs uppercase tracking-widest hover:text-primary transition-all ${activeView === 'home' && !selectedProduct ? 'text-primary font-bold border-b border-primary pb-0.5' : 'text-secondary'}`}
          >
            Shop
          </button>
          <button 
            onClick={() => { setActiveView('story'); }}
            className={`font-label-xs text-xs uppercase tracking-widest hover:text-primary transition-all ${activeView === 'story' ? 'text-primary font-bold border-b border-primary pb-0.5' : 'text-secondary'}`}
          >
            Stories
          </button>
          <button 
            onClick={() => { setActiveView('archive'); }}
            className={`font-label-xs text-xs uppercase tracking-widest hover:text-primary transition-all ${activeView === 'archive' ? 'text-primary font-bold border-b border-primary pb-0.5' : 'text-secondary'}`}
          >
            Archive ({archiveIds.length})
          </button>
        </nav>

        {/* Action icons */}
        <div className="flex items-center gap-5">
          <button 
            onClick={() => setSearchOpen(true)}
            className="text-primary hover:opacity-70 transition-opacity"
            title="Search Archive"
          >
            <Search className="w-5 h-5" />
          </button>
          
          <button 
            onClick={() => setStylistOpen(true)}
            className="text-primary hover:text-black flex items-center gap-1 border border-primary/20 px-2.5 py-1 hover:border-primary/60 transition-all"
            title="Open AI Stylist"
          >
            <Sparkles className="w-4 h-4" />
            <span className="font-label-xs text-[10px] hidden sm:inline uppercase tracking-widest">Stylist</span>
          </button>

          <button 
            onClick={() => setActiveView('cart')}
            className="relative text-primary hover:opacity-70 transition-opacity"
            title="View Bag"
          >
            <ShoppingBag className="w-5 h-5" />
            {cart.length > 0 && (
              <span className="absolute -top-1.5 -right-1.5 bg-black text-white font-mono text-[9px] w-4 h-4 rounded-full flex items-center justify-center">
                {cart.reduce((sum, item) => sum + item.quantity, 0)}
              </span>
            )}
          </button>
        </div>
      </header>

      {/* Side Navigation for Web (Fixed on Desktop shop view) */}
      {activeView === 'home' && !selectedProduct && (
        <aside className="hidden lg:flex fixed left-0 top-0 h-screen flex flex-col pt-32 w-64 px-margin-page z-10 border-r border-outline-variant/10">
          <div className="flex flex-col gap-6">
            <h3 className="font-label-xs text-xs font-bold text-primary uppercase tracking-widest border-b border-outline-variant/30 pb-2 mb-2">COLLECTIONS</h3>
            <button 
              onClick={() => {}}
              className="font-body-ui text-left text-body-ui uppercase tracking-widest text-primary font-bold pl-4 border-l-2 border-primary"
            >
              Shop All
            </button>
            <button 
              onClick={() => addToast('Outerwear collection filtered')}
              className="font-body-ui text-left text-body-ui uppercase tracking-widest text-secondary hover:text-primary pl-4 transition-all"
            >
              Outerwear
            </button>
            <button 
              onClick={() => addToast('Tailoring collection filtered')}
              className="font-body-ui text-left text-body-ui uppercase tracking-widest text-secondary hover:text-primary pl-4 transition-all"
            >
              Tailoring
            </button>
            <button 
              onClick={() => addToast('Objects collection filtered')}
              className="font-body-ui text-left text-body-ui uppercase tracking-widest text-secondary hover:text-primary pl-4 transition-all"
            >
              Objects
            </button>
          </div>
          
          <div className="mt-auto pb-28">
            <p className="font-label-xs text-[10px] text-secondary uppercase tracking-[0.2em] [writing-mode:vertical-lr] rotate-180">
              Spring / Summer 2024
            </p>
          </div>
        </aside>
      )}

      {/* Main Container */}
      <main className={`flex-grow mt-20 ${activeView === 'home' && !selectedProduct ? 'lg:ml-64' : ''}`}>
        
        {/* VIEW: HOME / LANDING PAGE */}
        {activeView === 'home' && !selectedProduct && (
          <div>
            {/* Parallax Hero */}
            <section className="relative h-[90vh] w-full overflow-hidden flex items-center justify-center bg-black">
              <div className="absolute inset-0 z-0">
                <img 
                  ref={heroImgRef}
                  className="w-full h-[120%] object-cover grayscale brightness-90 transition-transform duration-100 ease-out" 
                  alt="Minimalist architectural model wearing coat"
                  src="https://lh3.googleusercontent.com/aida-public/AB6AXuAn55Lh1fkFlnSpKGVc32NmLxRJyrCMRZ3flL5uarS52wR5TTGfHv-HQI9zrWod4K-zXLO-ZXHgJm4vixyDfXAktHYD670pFqfENekD43lgxHgul0j1GRdE1o8ffbrBVj3jF8Svo2GgE0LbmH4TghVAkbwSjqjv8GPk8JTmtbLq4BVkjCIZL9yiLXyoQmluG1bwYzyzRijlF3IDeE5d2CyvcPeoSvl5CnW8SwJ5MlMse-xspPR4PVdIssqpu1ctyqLhCsAMS1FxfWLm"
                />
                <div className="absolute inset-0 bg-black/20" />
              </div>
              <div className="relative z-10 text-center px-4">
                <h2 className="hero-title-mask font-display-xl text-4xl sm:text-6xl md:text-8xl tracking-tight mb-4 select-none">
                  NEW COLLECTION
                </h2>
                <p className="font-body-tech text-xs uppercase tracking-[0.4em] text-white/80">
                  Architectural Minimalism / Edition 004
                </p>
              </div>
              <div className="absolute bottom-10 left-1/2 -translate-x-1/2 z-10 animate-bounce">
                <ChevronDown className="w-8 h-8 text-white stroke-[1.5]" />
              </div>
            </section>

            {/* Content introduction */}
            <section className="px-margin-page pt-stack-xl pb-12">
              <div className="flex flex-col md:flex-row justify-between items-baseline gap-6 mb-16">
                <div className="max-w-xl">
                  <h3 className="font-display-xl text-3xl md:text-5xl leading-tight mb-6">The New Guard</h3>
                  <p className="font-body-ui text-body-ui text-secondary">
                    A rigorous exploration of silhouette and texture. Designed for the modern observer who finds beauty in technical precision and architectural restraint.
                  </p>
                </div>
                <div className="flex gap-4">
                  <button 
                    onClick={() => addToast('Exploring all collections')}
                    className="px-8 py-3.5 bg-black text-white font-body-tech text-[10px] uppercase tracking-widest hover:opacity-85 transition-all"
                  >
                    Explore All
                  </button>
                </div>
              </div>

              {/* Asymmetric Product Grid */}
              <div className="asymmetric-grid grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-x-12 gap-y-32">
                {products.slice(0, 6).map((product) => (
                  <div 
                    key={product.id}
                    onClick={() => {
                      setSelectedProduct(product);
                      setSelectedSize(product.sizeAvailability[0] || '');
                      window.scrollTo(0, 0);
                    }}
                    className="group cursor-pointer flex flex-col"
                  >
                    <div className="aspect-[3/4] overflow-hidden bg-surface-container mb-6 relative">
                      <img 
                        src={product.images[0]} 
                        alt={product.title} 
                        className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-102"
                      />
                      {archiveIds.includes(product.id) && (
                        <span className="absolute top-4 right-4 bg-white/95 backdrop-blur px-2 py-1 text-[9px] font-mono tracking-widest uppercase border border-black/10">
                          Archived
                        </span>
                      )}
                    </div>
                    <div className="flex justify-between items-start">
                      <div>
                        <h4 className="font-body-tech text-xs uppercase mb-1 tracking-widest">{product.title}</h4>
                        <p className="font-label-xs text-[10px] text-secondary uppercase tracking-widest">{product.category}</p>
                      </div>
                      <span className="font-body-tech text-xs">${product.price.toFixed(2)}</span>
                    </div>
                  </div>
                ))}
              </div>
            </section>

            {/* Editorial Highlight Panel */}
            <section className="py-stack-xl bg-surface-container-low px-margin-page overflow-hidden mt-20">
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-16 items-center">
                <div className="relative">
                  <div className="aspect-square bg-white p-6 sm:p-12 overflow-hidden border border-outline-variant/20 shadow-sm">
                    <img 
                      className="w-full h-full object-cover grayscale" 
                      alt="Wool detail closeup"
                      src={editorialStories[0].image}
                    />
                  </div>
                  <div className="absolute -bottom-6 -right-6 hidden md:block w-72 bg-[#ffffff] border border-outline-variant/30 p-6">
                    <p className="font-body-tech text-[10px] leading-relaxed uppercase opacity-50 mb-3">Material Analysis</p>
                    <h5 className="font-title-md text-lg mb-2">Virgin Wool Blend</h5>
                    <p className="font-label-xs text-[10px] text-secondary leading-relaxed uppercase tracking-wider">
                      Sourced from Northern Italy, our signature wool blend offers unparalleled structure and thermal regulation.
                    </p>
                  </div>
                </div>
                
                <div className="flex flex-col gap-6 pl-0 lg:pl-10">
                  <span className="font-label-xs text-xs text-primary uppercase tracking-[0.3em] font-semibold">The Process</span>
                  <h2 className="font-display-xl text-3xl md:text-5xl leading-tight text-primary">
                    Quiet Rigor in Every Stitch
                  </h2>
                  <p className="font-body-ui text-body-ui text-secondary leading-relaxed">
                    We believe that clothing should be a quiet companion to the wearer's life. Our design process begins with a rejection of the superfluous, focusing instead on the intersection of form, function, and permanence.
                  </p>
                  <button 
                    onClick={() => setActiveView('story')}
                    className="font-body-tech text-xs uppercase border-b border-primary w-fit pb-1 hover:opacity-75 transition-opacity mt-4 tracking-widest"
                  >
                    Read the Story
                  </button>
                </div>
              </div>
            </section>

            {/* Newsletter Subscription */}
            <section className="py-stack-xl px-margin-page flex flex-col items-center text-center max-w-2xl mx-auto my-12">
              <h3 className="font-display-xl text-2xl md:text-3xl mb-4">Join the Archive</h3>
              <p className="font-body-ui text-body-ui text-secondary mb-10">
                Receive notifications about limited releases, styling sheets, and editorial stories.
              </p>
              <form 
                onSubmit={(e) => { e.preventDefault(); addToast('Subscribed to Archive updates.'); }}
                className="w-full flex flex-col sm:flex-row gap-4"
              >
                <input 
                  className="flex-grow bg-transparent border-0 border-b border-primary font-body-tech text-xs focus:ring-0 focus:border-black px-0 py-3 rounded-none uppercase tracking-widest placeholder:text-neutral-400" 
                  placeholder="EMAIL ADDRESS" 
                  type="email" 
                  required
                />
                <button 
                  className="bg-black text-white font-body-tech text-[10px] uppercase tracking-widest px-8 py-3.5 hover:opacity-90 transition-opacity rounded-none" 
                  type="submit"
                >
                  Subscribe
                </button>
              </form>
            </section>
          </div>
        )}

        {/* VIEW: PRODUCT DETAILS PAGE */}
        {selectedProduct && (
          <section className="px-margin-page py-12">
            
            {/* Back button */}
            <button 
              onClick={() => {
                setSelectedProduct(null);
                // Return to home or archive based on previous state
                if (activeView !== 'archive') {
                  setActiveView('home');
                }
              }}
              className="flex items-center gap-2 font-body-tech text-xs uppercase tracking-widest text-secondary hover:text-primary mb-8 transition-colors"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>Back to {activeView === 'archive' ? 'Archive' : 'Shop'}</span>
            </button>

            <div className="flex flex-col md:flex-row w-full gap-12">
              
              {/* Left Side: Product Imagery (Scrollable Column) */}
              <div className="w-full md:w-[60%] flex flex-col gap-4">
                {selectedProduct.images.map((imgUrl, idx) => (
                  <div key={idx} className="overflow-hidden bg-surface-container-low border border-outline-variant/10">
                    <img 
                      className="w-full aspect-[2/3] object-cover hover:scale-102 transition-transform duration-700" 
                      src={imgUrl} 
                      alt={`${selectedProduct.title} view ${idx + 1}`}
                    />
                  </div>
                ))}
                {/* Fallback image if only 1 exists */}
                {selectedProduct.images.length === 1 && (
                  <div className="aspect-[2/3] bg-surface-container-low border border-outline-variant/10 flex items-center justify-center p-8">
                    <p className="font-body-tech text-xs text-secondary uppercase tracking-widest text-center">
                      Detailed close-ups archived for collection publication
                    </p>
                  </div>
                )}
              </div>

              {/* Right Side: Sticky Product Details */}
              <div className="w-full md:w-[40%] md:h-[calc(100vh-140px)] md:sticky md:top-28 overflow-y-auto pr-2 no-scrollbar">
                <div className="space-y-8 max-w-md">
                  <div>
                    <div className="flex items-center justify-between gap-4 mb-2">
                      <p className="font-label-xs text-[10px] text-outline uppercase tracking-widest">
                        COLLECTION / {selectedProduct.collection}
                      </p>
                      <span className="bg-black/5 px-2 py-0.5 text-[8px] font-mono tracking-widest uppercase text-secondary">
                        {selectedProduct.category}
                      </span>
                    </div>
                    <h1 className="font-headline-lg text-3xl sm:text-4xl text-primary leading-tight mb-4 tracking-tight">
                      {selectedProduct.title}
                    </h1>
                    <p className="font-title-md text-xl md:text-2xl text-primary font-semibold">
                      ${selectedProduct.price.toFixed(2)}
                    </p>
                  </div>

                  {/* Size Selection */}
                  <div className="space-y-4">
                    <div className="flex justify-between items-end border-b border-outline-variant/30 pb-2">
                      <span className="font-label-xs text-xs uppercase tracking-widest">Select Size</span>
                      <button 
                        onClick={() => addToast('Size Guide: Standard European tailors fit')}
                        className="font-label-xs text-[10px] text-outline uppercase cursor-pointer hover:text-primary transition-all tracking-widest"
                      >
                        Size Guide
                      </button>
                    </div>
                    <div className="grid grid-cols-4 gap-2">
                      {selectedProduct.sizeAvailability.map((size) => (
                        <button 
                          key={size}
                          onClick={() => setSelectedSize(size)}
                          className={`border py-3.5 font-body-tech text-xs uppercase transition-all rounded-none ${selectedSize === size ? 'border-black bg-black text-white' : 'border-outline-variant/40 hover:border-black text-primary'}`}
                        >
                          {size}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Action buttons */}
                  <div className="flex flex-col gap-3 pt-2">
                    <button 
                      onClick={() => addToCart(selectedProduct, selectedSize)}
                      className="w-full bg-black text-white py-5 font-body-ui text-xs uppercase tracking-[0.2em] hover:opacity-85 transition-opacity rounded-none"
                    >
                      Add to Shopping Bag
                    </button>
                    <button 
                      onClick={() => toggleArchive(selectedProduct.id)}
                      className="w-full border border-black text-primary py-5 font-body-ui text-xs uppercase tracking-[0.2em] hover:bg-black hover:text-white transition-all flex items-center justify-center gap-2 rounded-none"
                    >
                      <Heart className={`w-4 h-4 ${archiveIds.includes(selectedProduct.id) ? 'fill-black' : ''}`} />
                      <span>{archiveIds.includes(selectedProduct.id) ? 'Remove from Archive' : 'Add to Archive'}</span>
                    </button>
                  </div>

                  {/* Accordion Panels */}
                  <div className="pt-4 border-t border-outline-variant/20 space-y-4">
                    {/* Description */}
                    <div className="border-b border-outline-variant/20 pb-4">
                      <button 
                        onClick={() => setOpenAccordions(prev => ({ ...prev, description: !prev.description }))}
                        className="w-full flex justify-between items-center text-left py-2"
                      >
                        <span className="font-body-ui text-xs uppercase tracking-widest font-semibold">Description</span>
                        {openAccordions.description ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                      </button>
                      {openAccordions.description && (
                        <p className="pt-2 text-secondary font-body-ui text-xs leading-relaxed uppercase tracking-wide">
                          {selectedProduct.description}
                        </p>
                      )}
                    </div>

                    {/* Details & Care */}
                    <div className="border-b border-outline-variant/20 pb-4">
                      <button 
                        onClick={() => setOpenAccordions(prev => ({ ...prev, details: !prev.details }))}
                        className="w-full flex justify-between items-center text-left py-2"
                      >
                        <span className="font-body-ui text-xs uppercase tracking-widest font-semibold">Details & Care</span>
                        {openAccordions.details ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                      </button>
                      {openAccordions.details && (
                        <ul className="pt-2 text-secondary font-body-ui text-xs leading-relaxed list-disc list-inside space-y-1.5 uppercase tracking-wide">
                          {selectedProduct.details.map((detail, dIdx) => (
                            <li key={dIdx}>{detail}</li>
                          ))}
                        </ul>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </section>
        )}

        {/* VIEW: CART PAGE */}
        {activeView === 'cart' && (
          <section className="px-margin-page py-12 max-w-7xl mx-auto">
            <header className="mb-12 border-b border-outline-variant/20 pb-4 flex items-baseline justify-between">
              <h1 className="font-headline-lg text-2xl md:text-4xl uppercase tracking-tight font-bold">YOUR BAG</h1>
              <p className="font-body-tech text-xs text-secondary uppercase tracking-widest">
                {cart.reduce((sum, item) => sum + item.quantity, 0)} ITEMS TOTAL
              </p>
            </header>

            {cart.length === 0 ? (
              <div className="py-24 text-center border border-dashed border-outline-variant/40">
                <ShoppingBag className="w-12 h-12 mx-auto text-secondary mb-4 stroke-[1]" />
                <p className="font-body-ui text-sm text-secondary uppercase tracking-widest mb-6">Your shopping bag is currently empty.</p>
                <button 
                  onClick={() => setActiveView('home')}
                  className="bg-black text-white px-8 py-3.5 text-xs font-body-tech uppercase tracking-widest hover:opacity-85"
                >
                  Return to Catalog
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-12">
                
                {/* Left Side: Bag Items */}
                <section className="lg:col-span-7 space-y-8">
                  {cart.map((item) => (
                    <div 
                      key={`${item.product.id}-${item.selectedSize}`} 
                      className="flex gap-6 sm:gap-10 pb-8 border-b border-outline-variant/10"
                    >
                      <div 
                        className="w-28 sm:w-36 aspect-[3/4] overflow-hidden bg-surface-container-low border border-outline-variant/10 cursor-pointer"
                        onClick={() => {
                          setSelectedProduct(item.product);
                          setSelectedSize(item.selectedSize);
                        }}
                      >
                        <img 
                          alt={item.product.title} 
                          className="w-full h-full object-cover image-reveal" 
                          src={item.product.images[0]} 
                        />
                      </div>
                      
                      <div className="flex-grow flex flex-col justify-between py-1">
                        <div className="space-y-3">
                          <div className="flex justify-between items-start gap-4">
                            <div>
                              <p className="font-body-tech text-[10px] text-outline uppercase tracking-widest">{item.product.category}</p>
                              <h2 
                                className="font-title-md text-base sm:text-lg mt-0.5 tracking-tight hover:underline cursor-pointer"
                                onClick={() => {
                                  setSelectedProduct(item.product);
                                  setSelectedSize(item.selectedSize);
                                }}
                              >
                                {item.product.title}
                              </h2>
                            </div>
                            <p className="font-body-ui text-xs sm:text-sm font-semibold">${(item.product.price * item.quantity).toFixed(2)}</p>
                          </div>
                          
                          <div className="space-y-1 text-[11px] uppercase tracking-wider text-secondary">
                            <p><span className="text-outline">Size:</span> {item.selectedSize}</p>
                            <p><span className="text-outline">Unit Price:</span> ${item.product.price.toFixed(2)}</p>
                          </div>
                        </div>

                        <div className="flex items-center justify-between mt-6">
                          {/* Quantity control */}
                          <div className="flex items-center border border-outline-variant/30 px-3 h-9 gap-4 bg-white">
                            <button 
                              onClick={() => updateQuantity(item.product.id, item.selectedSize, -1)}
                              className="text-secondary hover:text-black transition-colors"
                            >
                              <Minus className="w-3.5 h-3.5" />
                            </button>
                            <span className="font-body-tech text-xs w-4 text-center">{String(item.quantity).padStart(2, '0')}</span>
                            <button 
                              onClick={() => updateQuantity(item.product.id, item.selectedSize, 1)}
                              className="text-secondary hover:text-black transition-colors"
                            >
                              <Plus className="w-3.5 h-3.5" />
                            </button>
                          </div>
                          
                          <button 
                            onClick={() => removeFromCart(item.product.id, item.selectedSize)}
                            className="font-label-xs text-[10px] text-outline hover:text-black uppercase tracking-widest transition-all"
                          >
                            Remove
                          </button>
                        </div>
                      </div>
                    </div>
                  ))}
                </section>

                {/* Right Side: Order Summary */}
                <aside className="lg:col-span-5">
                  <div className="bg-surface-container-low p-6 sm:p-8 border border-outline-variant/10">
                    <h3 className="font-body-tech text-xs uppercase tracking-widest border-b border-outline-variant/30 pb-4 mb-6 font-bold">
                      ORDER SUMMARY
                    </h3>
                    
                    <div className="space-y-4">
                      <div className="flex justify-between font-body-ui text-xs">
                        <span className="text-secondary uppercase tracking-widest">Subtotal</span>
                        <span className="font-semibold">${subtotal.toFixed(2)}</span>
                      </div>
                      
                      <div className="flex justify-between font-body-ui text-xs">
                        <span className="text-secondary uppercase tracking-widest">Shipping</span>
                        <span className="font-body-tech text-[10px] text-secondary">
                          {isFreeShipping ? 'FREE GLOBAL SHIPPING' : 'ADD $15.00'}
                        </span>
                      </div>
                      
                      <div className="flex justify-between font-body-ui text-xs">
                        <span className="text-secondary uppercase tracking-widest">Taxes</span>
                        <span>$0.00</span>
                      </div>

                      <div className="pt-6 mt-4 border-t border-outline-variant/30 flex justify-between items-baseline">
                        <span className="font-title-md text-base uppercase tracking-tighter font-bold">TOTAL</span>
                        <span className="font-title-md text-lg font-bold">${(total + (isFreeShipping ? 0 : 15)).toFixed(2)}</span>
                      </div>
                    </div>

                    <div className="mt-8 space-y-3">
                      <button 
                        onClick={() => setCheckoutModalOpen(true)}
                        className="w-full bg-black text-white h-14 uppercase font-body-ui text-xs tracking-[0.25em] hover:opacity-85 transition-all rounded-none"
                      >
                        Proceed to Checkout
                      </button>
                      <button 
                        onClick={() => { addToast('Express Checkout Initiated'); setCheckoutModalOpen(true); }}
                        className="w-full bg-transparent border border-black text-black h-14 uppercase font-body-ui text-xs tracking-[0.25em] hover:bg-black hover:text-white transition-all rounded-none"
                      >
                        Express Pay
                      </button>
                    </div>

                    <div className="mt-8 space-y-4 border-t border-outline-variant/20 pt-6">
                      <div className="flex items-start gap-3">
                        <Truck className="w-4 h-4 text-secondary stroke-[1.5]" />
                        <p className="font-body-tech text-[10px] text-secondary uppercase leading-relaxed">
                          Free global shipping on orders over $500. Packaged in recycled custom-tailored boxes.
                        </p>
                      </div>
                      <div className="flex items-start gap-3">
                        <Lock className="w-4 h-4 text-secondary stroke-[1.5]" />
                        <p className="font-body-tech text-[10px] text-secondary uppercase leading-relaxed">
                          Secure, encrypted card transactions with immediate dispatch notifications.
                        </p>
                      </div>
                    </div>
                  </div>
                </aside>
              </div>
            )}
          </section>
        )}

        {/* VIEW: ARCHIVE (WISHLIST) */}
        {activeView === 'archive' && (
          <section className="px-margin-page py-12 max-w-7xl mx-auto">
            <header className="mb-12 border-b border-outline-variant/20 pb-4">
              <h1 className="font-headline-lg text-2xl md:text-4xl uppercase tracking-tight font-bold">THE ARCHIVE</h1>
              <p className="font-body-tech text-xs text-secondary uppercase tracking-widest mt-1">
                A personal catalogue of saved garments and technical silhouettes.
              </p>
            </header>

            {archiveIds.length === 0 ? (
              <div className="py-24 text-center border border-dashed border-outline-variant/40">
                <Heart className="w-12 h-12 mx-auto text-secondary mb-4 stroke-[1]" />
                <p className="font-body-ui text-sm text-secondary uppercase tracking-widest mb-6">Your personal archive is empty.</p>
                <button 
                  onClick={() => setActiveView('home')}
                  className="bg-black text-white px-8 py-3.5 text-xs font-body-tech uppercase tracking-widest hover:opacity-85"
                >
                  Return to Catalog
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-x-12 gap-y-24">
                {products.filter(p => archiveIds.includes(p.id)).map((product) => (
                  <div key={product.id} className="group flex flex-col relative">
                    <div 
                      onClick={() => {
                        setSelectedProduct(product);
                        setSelectedSize(product.sizeAvailability[0] || '');
                      }}
                      className="aspect-[3/4] overflow-hidden bg-surface-container mb-6 border border-outline-variant/10 cursor-pointer"
                    >
                      <img 
                        src={product.images[0]} 
                        alt={product.title} 
                        className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-102"
                      />
                    </div>
                    <div className="flex justify-between items-start">
                      <div 
                        onClick={() => {
                          setSelectedProduct(product);
                          setSelectedSize(product.sizeAvailability[0] || '');
                        }}
                        className="cursor-pointer"
                      >
                        <h4 className="font-body-tech text-xs uppercase mb-1 tracking-widest">{product.title}</h4>
                        <p className="font-label-xs text-[10px] text-secondary uppercase tracking-widest">{product.category}</p>
                      </div>
                      <div className="flex items-center gap-3">
                        <span className="font-body-tech text-xs">${product.price.toFixed(2)}</span>
                        <button 
                          onClick={() => toggleArchive(product.id)}
                          className="text-red-600 hover:text-red-800 transition-colors"
                          title="Remove from archive"
                        >
                          <X className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        )}

        {/* VIEW: STORIES / MANIFESTO */}
        {activeView === 'story' && (
          <section className="px-margin-page py-12 max-w-4xl mx-auto">
            <header className="mb-12 text-center">
              <span className="font-label-xs text-xs uppercase tracking-[0.35em] text-secondary font-bold">EDITORIAL STORY</span>
              <h1 className="font-display-xl text-3xl sm:text-5xl uppercase tracking-tight text-primary mt-3 leading-tight">
                Quiet Rigor
              </h1>
              <p className="font-body-tech text-[10px] text-secondary uppercase tracking-[0.2em] mt-3">
                Published Edition 004 / 2024
              </p>
            </header>

            <div className="space-y-12">
              <div className="aspect-[16/9] overflow-hidden border border-outline-variant/10">
                <img 
                  className="w-full h-full object-cover grayscale" 
                  src="https://lh3.googleusercontent.com/aida-public/AB6AXuAn55Lh1fkFlnSpKGVc32NmLxRJyrCMRZ3flL5uarS52wR5TTGfHv-HQI9zrWod4K-zXLO-ZXHgJm4vixyDfXAktHYD670pFqfENekD43lgxHgul0j1GRdE1o8ffbrBVj3jF8Svo2GgE0LbmH4TghVAkbwSjqjv8GPk8JTmtbLq4BVkjCIZL9yiLXyoQmluG1bwYzyzRijlF3IDeE5d2CyvcPeoSvl5CnW8SwJ5MlMse-xspPR4PVdIssqpu1ctyqLhCsAMS1FxfWLm" 
                  alt="Minimalist design lookbook"
                />
              </div>

              <div className="font-body-ui text-sm leading-relaxed text-secondary space-y-6 uppercase tracking-widest text-center max-w-2xl mx-auto">
                <p>
                  "We believe that clothing should be a quiet companion to the wearer's life. Our design process begins with a rejection of the superfluous, focusing instead on the intersection of form, function, and permanence."
                </p>
                <p>
                  "Every panel, pocket flap, and hem in our Edition 004 catalog is placed with geometric purpose. Whitespace is a material element used to frame garments, elevating silhouettes to structural designs."
                </p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-8 items-center pt-8 border-t border-outline-variant/20">
                <div>
                  <h3 className="font-headline-lg text-lg uppercase tracking-tight font-bold mb-4">Italian Virgin Wool</h3>
                  <p className="font-body-ui text-xs text-secondary leading-relaxed uppercase tracking-wider">
                    Our fabrics are selected with intense rigor. Sourced from sustainable mills in Northern Italy, the virgin wool weaves offer natural water-repellence, dynamic heat isolation, and a dense drape that retains clean angles under movement.
                  </p>
                </div>
                <div className="aspect-[4/3] overflow-hidden bg-neutral-200 border border-outline-variant/10">
                  <img 
                    className="w-full h-full object-cover grayscale" 
                    src={editorialStories[0].image} 
                    alt="Fabric macro shot" 
                  />
                </div>
              </div>

              <div className="text-center pt-12">
                <button 
                  onClick={() => { setActiveView('home'); }}
                  className="bg-black text-white px-8 py-3.5 text-xs font-body-tech uppercase tracking-widest hover:opacity-85"
                >
                  Return to Archive Catalog
                </button>
              </div>
            </div>
          </section>
        )}

      </main>

      {/* Footer Grid */}
      <footer className="w-full py-16 border-t border-outline-variant/40 px-margin-page bg-surface flex flex-col md:flex-row justify-between items-start gap-10 mt-20">
        <div className="flex flex-col gap-4">
          <h4 className="font-display-xl text-3xl text-primary font-bold">N0TE</h4>
          <p className="font-body-tech text-[10px] uppercase text-secondary tracking-widest">
            © 2024 N0TE ARCHIVE. ALL RIGHTS RESERVED.
          </p>
        </div>
        <div className="flex flex-wrap gap-x-16 gap-y-8">
          <div className="flex flex-col gap-2">
            <p className="font-label-xs text-xs font-bold text-primary mb-2 uppercase tracking-widest">Information</p>
            <a href="#" className="font-body-tech text-[10px] text-secondary hover:text-primary uppercase tracking-widest">Shipping</a>
            <a href="#" className="font-body-tech text-[10px] text-secondary hover:text-primary uppercase tracking-widest">Returns</a>
            <a href="#" className="font-body-tech text-[10px] text-secondary hover:text-primary uppercase tracking-widest">Terms</a>
          </div>
          <div className="flex flex-col gap-2">
            <p className="font-label-xs text-xs font-bold text-primary mb-2 uppercase tracking-widest">Connect</p>
            <a href="#" className="font-body-tech text-[10px] text-secondary hover:text-primary uppercase tracking-widest">Instagram</a>
            <a href="#" className="font-body-tech text-[10px] text-secondary hover:text-primary uppercase tracking-widest">Twitter</a>
            <a href="#" className="font-body-tech text-[10px] text-secondary hover:text-primary uppercase tracking-widest">Contact</a>
          </div>
          <div className="flex flex-col gap-2">
            <p className="font-label-xs text-xs font-bold text-primary mb-2 uppercase tracking-widest">Sustainability</p>
            <a href="#" className="font-body-tech text-[10px] text-secondary hover:text-primary uppercase underline tracking-widest">Manifesto</a>
          </div>
        </div>
      </footer>

      {/* Mobile Navigation bar at bottom */}
      <div className="md:hidden fixed bottom-0 left-0 w-full bg-surface/90 backdrop-blur-md border-t border-outline-variant/30 flex justify-around items-center py-3.5 z-40">
        <button 
          onClick={() => { setActiveView('home'); setSelectedProduct(null); }}
          className={`flex flex-col items-center ${activeView === 'home' && !selectedProduct ? 'text-primary' : 'text-secondary'}`}
        >
          <span className="material-symbols-outlined text-lg">grid_view</span>
          <span className="font-label-xs text-[8px] uppercase mt-0.5 tracking-wider">Shop</span>
        </button>
        <button 
          onClick={() => { setActiveView('story'); }}
          className={`flex flex-col items-center ${activeView === 'story' ? 'text-primary' : 'text-secondary'}`}
        >
          <span className="material-symbols-outlined text-lg">auto_stories</span>
          <span className="font-label-xs text-[8px] uppercase mt-0.5 tracking-wider">Stories</span>
        </button>
        <button 
          onClick={() => { setActiveView('archive'); }}
          className={`flex flex-col items-center ${activeView === 'archive' ? 'text-primary' : 'text-secondary'}`}
        >
          <span className="material-symbols-outlined text-lg">favorite</span>
          <span className="font-label-xs text-[8px] uppercase mt-0.5 tracking-wider">Archive</span>
        </button>
        <button 
          onClick={() => { setActiveView('cart'); }}
          className={`flex flex-col items-center ${activeView === 'cart' ? 'text-primary' : 'text-secondary'}`}
        >
          <span className="material-symbols-outlined text-lg">shopping_bag</span>
          <span className="font-label-xs text-[8px] uppercase mt-0.5 tracking-wider">Cart</span>
        </button>
      </div>

      {/* MODAL: CHECKOUT */}
      {checkoutModalOpen && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-[#ffffff] border border-outline-variant/40 w-full max-w-lg p-6 sm:p-8 relative max-h-[90vh] overflow-y-auto no-scrollbar">
            {checkoutState !== 'submitting' && (
              <button 
                onClick={() => {
                  setCheckoutModalOpen(false);
                  setCheckoutState('idle');
                  setCheckoutError('');
                }}
                className="absolute top-4 right-4 text-secondary hover:text-black transition-colors print:hidden"
              >
                <X className="w-5 h-5" />
              </button>
            )}

            {checkoutState === 'submitting' ? (
              <div className="py-12 flex flex-col items-center justify-center space-y-6">
                <div className="w-8 h-8 border-2 border-black border-t-transparent animate-spin rounded-none" />
                <div className="space-y-3 w-full max-w-xs font-mono text-[10px] tracking-widest text-left">
                  <div className="flex justify-between items-center">
                    <span>1. VALIDATING ORDER REQUIREMENTS</span>
                    <span className={checkoutProcessingStep >= 0 ? "text-green-600 font-bold animate-pulse" : "text-neutral-300"}>
                      {checkoutProcessingStep > 0 ? "[DONE]" : "[RUNNING]"}
                    </span>
                  </div>
                  <div className="flex justify-between items-center">
                    <span>2. AUTHORIZING GATEWAY FUNDS</span>
                    <span className={checkoutProcessingStep >= 1 ? "text-green-600 font-bold animate-pulse" : "text-neutral-300"}>
                      {checkoutProcessingStep > 1 ? "[DONE]" : checkoutProcessingStep === 1 ? "[RUNNING]" : "[PENDING]"}
                    </span>
                  </div>
                  <div className="flex justify-between items-center">
                    <span>3. GENERATING SECURE INVOICE</span>
                    <span className={checkoutProcessingStep >= 2 ? "text-green-600 font-bold animate-pulse" : "text-neutral-300"}>
                      {checkoutProcessingStep === 2 ? "[RUNNING]" : "[PENDING]"}
                    </span>
                  </div>
                </div>
              </div>
            ) : checkoutState === 'success' ? (
              <div className="space-y-6 font-body-tech uppercase text-xs" id="printable-invoice">
                <div className="border-b border-black pb-4 text-center">
                  <span className="font-display-xl text-3xl font-bold tracking-tighter">N0TE ARCHIVE</span>
                  <p className="font-mono text-[9px] tracking-widest text-neutral-400 mt-1">TRANSACTION RECEIPT / INVOICE</p>
                </div>

                <div className="grid grid-cols-2 gap-4 text-[10px] font-mono tracking-wider border-b border-outline-variant/30 pb-4">
                  <div>
                    <span className="text-neutral-400 block mb-1">ORDER ID:</span>
                    <span className="font-bold text-black text-xs font-mono">{placedOrder?.id}</span>
                  </div>
                  <div>
                    <span className="text-neutral-400 block mb-1">TIMESTAMP:</span>
                    <span>{placedOrder ? new Date(placedOrder.created_at).toLocaleString() : ''}</span>
                  </div>
                  <div className="col-span-2">
                    <span className="text-neutral-400 block mb-1">SHIPPING DESTINATION:</span>
                    <div className="text-black leading-relaxed font-mono">
                      <div>{placedOrder?.email}</div>
                      <div>{placedOrder?.shipping_address}</div>
                      <div>{placedOrder?.city}, {placedOrder?.postal_code}</div>
                    </div>
                  </div>
                </div>

                <div className="space-y-2">
                  <span className="font-mono text-[9px] text-neutral-400 tracking-wider">Garments Curation Summary</span>
                  <div className="border border-outline-variant/30 divide-y divide-outline-variant/30">
                    {placedOrder?.items?.map((item: any, idx: number) => (
                      <div key={idx} className="flex gap-4 p-3 bg-neutral-50/50 items-center">
                        <img src={item.product?.images?.[0]} alt={item.product?.title} className="w-10 aspect-[3/4] object-cover border border-outline-variant/20" />
                        <div className="flex-grow min-w-0">
                          <h4 className="font-bold text-[11px] truncate">{item.product?.title}</h4>
                          <div className="font-mono text-[8px] text-neutral-400 tracking-widest mt-0.5">SIZE {item.selectedSize} // QTY {item.quantity}</div>
                        </div>
                        <div className="text-right font-mono font-bold self-center">
                          ${(item.product?.price * item.quantity).toFixed(2)}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="border-t border-black pt-4 font-mono text-[10px] tracking-wider space-y-1.5 border-b border-outline-variant/30 pb-4">
                  <div className="flex justify-between">
                    <span>SUBTOTAL</span>
                    <span>${placedOrder?.subtotal?.toFixed(2)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span>SHIPPING</span>
                    <span>{placedOrder?.shipping === 0 ? 'FREE' : `$${placedOrder?.shipping?.toFixed(2)}`}</span>
                  </div>
                  <div className="flex justify-between font-bold text-xs border-t border-black pt-2 text-black">
                    <span>TOTAL CHARGED</span>
                    <span>${placedOrder?.total?.toFixed(2)}</span>
                  </div>
                </div>

                <div className="pt-2 flex flex-col gap-2 print:hidden">
                  <button 
                    onClick={() => window.print()}
                    className="w-full border border-black py-3 hover:bg-neutral-50 font-mono text-xs uppercase tracking-widest cursor-pointer transition-colors"
                  >
                    Print Receipt
                  </button>
                  <button 
                    onClick={() => {
                      setCheckoutState('idle');
                      setPlacedOrder(null);
                      setCheckoutModalOpen(false);
                      setActiveView('home');
                      // Reset fields
                      setCheckoutEmail('');
                      setCheckoutAddress('');
                      setCheckoutCity('');
                      setCheckoutZip('');
                      setCheckoutCardNumber('');
                      setCheckoutExpiry('');
                      setCheckoutCvc('');
                    }}
                    className="w-full bg-black text-white py-4 hover:opacity-85 font-mono text-xs uppercase tracking-widest cursor-pointer transition-opacity"
                  >
                    Return to Catalog
                  </button>
                </div>
              </div>
            ) : (
              <div>
                <header className="mb-6 border-b border-outline-variant/30 pb-3">
                  <h2 className="font-title-md text-xl uppercase tracking-widest font-bold flex items-center gap-2">
                    <Lock className="w-4 h-4" /> Secure checkout
                  </h2>
                </header>

                <form onSubmit={handleCheckoutSubmit} className="space-y-4">
                  {checkoutError && (
                    <div className="bg-red-50 border border-red-200 text-red-700 font-mono text-[10px] p-3 uppercase tracking-widest">
                      Error: {checkoutError}
                    </div>
                  )}

                  <div className="space-y-1">
                    <label className="font-label-xs text-[9px] text-outline uppercase block tracking-widest">Email Address</label>
                    <input 
                      className="w-full bg-transparent border border-outline-variant/40 p-2.5 text-xs focus:ring-1 focus:ring-black focus:border-black rounded-none uppercase" 
                      type="email" 
                      value={checkoutEmail}
                      onChange={(e) => setCheckoutEmail(e.target.value)}
                      required 
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="font-label-xs text-[9px] text-outline uppercase block tracking-widest">Shipping Address</label>
                    <input 
                      className="w-full bg-transparent border border-outline-variant/40 p-2.5 text-xs focus:ring-1 focus:ring-black focus:border-black rounded-none uppercase mb-2" 
                      placeholder="STREET ADDRESS" 
                      type="text" 
                      value={checkoutAddress}
                      onChange={(e) => setCheckoutAddress(e.target.value)}
                      required 
                    />
                    <div className="grid grid-cols-2 gap-2">
                      <input 
                        className="bg-transparent border border-outline-variant/40 p-2.5 text-xs focus:ring-1 focus:ring-black focus:border-black rounded-none uppercase" 
                        placeholder="CITY" 
                        type="text" 
                        value={checkoutCity}
                        onChange={(e) => setCheckoutCity(e.target.value)}
                        required 
                      />
                      <input 
                        className="bg-transparent border border-outline-variant/40 p-2.5 text-xs focus:ring-1 focus:ring-black focus:border-black rounded-none uppercase" 
                        placeholder="POSTAL CODE" 
                        type="text" 
                        value={checkoutZip}
                        onChange={(e) => setCheckoutZip(e.target.value)}
                        required 
                      />
                    </div>
                  </div>

                  <div className="space-y-1">
                    <label className="font-label-xs text-[9px] text-outline uppercase block tracking-widest">Card Details</label>
                    <input 
                      className="w-full bg-transparent border border-outline-variant/40 p-2.5 text-xs focus:ring-1 focus:ring-black focus:border-black rounded-none uppercase mb-2" 
                      placeholder="CARD NUMBER (16 DIGITS)" 
                      type="text" 
                      maxLength={16} 
                      value={checkoutCardNumber}
                      onChange={(e) => {
                        const val = e.target.value.replace(/\D/g, '');
                        if (val.length <= 16) setCheckoutCardNumber(val);
                      }}
                      required 
                    />
                    <div className="grid grid-cols-2 gap-2">
                      <input 
                        className="bg-transparent border border-outline-variant/40 p-2.5 text-xs focus:ring-1 focus:ring-black focus:border-black rounded-none uppercase" 
                        placeholder="MM/YY" 
                        type="text" 
                        maxLength={5} 
                        value={checkoutExpiry}
                        onChange={(e) => {
                          let val = e.target.value.replace(/\D/g, '');
                          if (val.length > 4) val = val.substring(0, 4);
                          if (val.length > 2) {
                            val = val.substring(0, 2) + '/' + val.substring(2);
                          }
                          setCheckoutExpiry(val);
                        }}
                        required 
                      />
                      <input 
                        className="bg-transparent border border-outline-variant/40 p-2.5 text-xs focus:ring-1 focus:ring-black focus:border-black rounded-none uppercase" 
                        placeholder="CVC" 
                        type="text" 
                        maxLength={4} 
                        value={checkoutCvc}
                        onChange={(e) => {
                          const val = e.target.value.replace(/\D/g, '');
                          if (val.length <= 4) setCheckoutCvc(val);
                        }}
                        required 
                      />
                    </div>
                  </div>

                  <div className="pt-4 border-t border-outline-variant/20 flex flex-col gap-2">
                    <button 
                      type="submit" 
                      className="w-full bg-black text-white py-4 font-body-ui text-xs uppercase tracking-widest hover:opacity-85 cursor-pointer"
                    >
                      Pay ${(subtotal + (isFreeShipping ? 0 : 15)).toFixed(2)}
                    </button>
                    <button 
                      type="button"
                      onClick={() => {
                        setCheckoutModalOpen(false);
                        setCheckoutState('idle');
                        setCheckoutError('');
                      }}
                      className="w-full border border-neutral-300 py-3 font-body-tech text-xs uppercase tracking-widest hover:bg-neutral-50 cursor-pointer"
                    >
                      Cancel
                    </button>
                  </div>
                </form>
              </div>
            )}
          </div>
        </div>
      )}

      {/* DRAWER: MOBILE NAVIGATION MENU */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 flex">
          <div className="fixed inset-0 bg-black/40 backdrop-blur-sm" onClick={() => setMobileMenuOpen(false)} />
          <div className="relative w-80 max-w-xs bg-white h-full p-6 flex flex-col justify-between shadow-2xl animate-slide-right">
            <div>
              <div className="flex justify-between items-center mb-10">
                <span className="font-display-xl text-xl font-bold tracking-tighter">N0TE</span>
                <button onClick={() => setMobileMenuOpen(false)} className="text-secondary hover:text-black">
                  <X className="w-5 h-5" />
                </button>
              </div>
              <nav className="flex flex-col gap-6">
                <button 
                  onClick={() => { setActiveView('home'); setSelectedProduct(null); setMobileMenuOpen(false); }}
                  className="font-body-ui text-left text-sm uppercase tracking-widest font-bold"
                >
                  Shop Catalog
                </button>
                <button 
                  onClick={() => { setActiveView('story'); setMobileMenuOpen(false); }}
                  className="font-body-ui text-left text-sm uppercase tracking-widest"
                >
                  Stories
                </button>
                <button 
                  onClick={() => { setActiveView('archive'); setMobileMenuOpen(false); }}
                  className="font-body-ui text-left text-sm uppercase tracking-widest"
                >
                  Archive ({archiveIds.length})
                </button>
                <button 
                  onClick={() => { setActiveView('cart'); setMobileMenuOpen(false); }}
                  className="font-body-ui text-left text-sm uppercase tracking-widest"
                >
                  Cart ({cart.reduce((sum, item) => sum + item.quantity, 0)})
                </button>
              </nav>
            </div>
            
            <div className="pb-8 border-t border-outline-variant/30 pt-6">
              <p className="font-label-xs text-[10px] text-secondary uppercase tracking-widest mb-1">
                Spring / Summer 2024
              </p>
              <p className="font-body-tech text-[9px] text-neutral-400 uppercase tracking-widest">
                Edition 004 - Architectural Rigor
              </p>
            </div>
          </div>
        </div>
      )}

      {/* OVERLAY: SEARCH MODAL */}
      {searchOpen && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex flex-col justify-start pt-20 px-margin-page">
          <div className="fixed inset-0 -z-10" onClick={() => setSearchOpen(false)} />
          <div className="bg-[#ffffff] border border-outline-variant/40 w-full max-w-3xl mx-auto p-6 sm:p-8 flex flex-col max-h-[80vh]">
            <div className="flex justify-between items-center mb-6">
              <span className="font-body-tech text-xs uppercase tracking-widest font-semibold">Search Archive</span>
              <button 
                onClick={() => { setSearchOpen(false); setSearchQuery(''); }}
                className="text-secondary hover:text-black"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="relative border-b border-black mb-6">
              <input 
                autoFocus
                type="text" 
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="ENTER SEARCH QUERY (COAT, DENIM, TROUSERS...)"
                className="w-full bg-transparent border-none focus:ring-0 px-0 py-3 font-body-tech text-sm uppercase tracking-widest placeholder:text-neutral-400 rounded-none"
              />
              <Search className="absolute right-0 top-3.5 w-5 h-5 text-secondary" />
            </div>

            <div className="flex-grow overflow-y-auto pr-2 no-scrollbar">
              {searchQuery.trim() === '' ? (
                <div className="py-10 text-center">
                  <p className="font-body-ui text-xs text-secondary uppercase tracking-widest">Start typing to search our Edition 004 catalog.</p>
                </div>
              ) : filteredProducts.length === 0 ? (
                <div className="py-10 text-center">
                  <p className="font-body-ui text-xs text-secondary uppercase tracking-widest">No matching items found in our archive.</p>
                </div>
              ) : (
                <div className="space-y-4">
                  <p className="font-label-xs text-[9px] text-secondary uppercase tracking-widest">
                    {filteredProducts.length} ITEMS FOUND
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    {filteredProducts.map(p => (
                      <div 
                        key={p.id}
                        onClick={() => {
                          setSelectedProduct(p);
                          setSelectedSize(p.sizeAvailability[0] || '');
                          setSearchOpen(false);
                          setSearchQuery('');
                        }}
                        className="flex gap-4 p-2.5 border border-outline-variant/10 hover:border-black cursor-pointer bg-neutral-50 transition-colors"
                      >
                        <img src={p.images[0]} alt={p.title} className="w-12 aspect-[3/4] object-cover border border-outline-variant/20" />
                        <div>
                          <h4 className="font-body-tech text-xs uppercase font-bold tracking-widest">{p.title}</h4>
                          <p className="font-label-xs text-[9px] text-secondary uppercase tracking-widest mt-0.5">{p.category}</p>
                          <p className="font-body-tech text-[10px] mt-1">${p.price.toFixed(2)}</p>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* DRAWER: AI ARCHIVE STYLIST PANEL */}
      {stylistOpen && (
        <div className="fixed inset-0 z-50 flex justify-end">
          <div className="fixed inset-0 bg-black/40 backdrop-blur-sm" onClick={() => setStylistOpen(false)} />
          <div className="relative w-full max-w-md bg-[#ffffff] h-full flex flex-col justify-between shadow-2xl animate-slide-left z-10 border-l border-outline-variant/40">
            
            {/* Stylist Header */}
            <div className="p-6 border-b border-outline-variant/30 flex justify-between items-center">
              <div className="flex items-center gap-2">
                <Sparkles className="w-5 h-5 text-black" />
                <h3 className="font-title-md text-base uppercase tracking-widest font-bold">Archive Stylist</h3>
              </div>
              <button onClick={() => setStylistOpen(false)} className="text-secondary hover:text-black">
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* API Key Configuration section (collapsible/subtle) */}
            <div className="bg-neutral-50 px-6 py-3 border-b border-outline-variant/20 flex flex-col gap-1.5">
              <div className="flex justify-between items-center">
                <span className="font-label-xs text-[8px] text-secondary uppercase tracking-widest">GEMINI AI API KEY status:</span>
                <span className={`font-mono text-[8px] px-1.5 py-0.5 ${localApiKey ? 'bg-green-100 text-green-800' : 'bg-amber-100 text-amber-800'}`}>
                  {localApiKey ? 'CONFIGURED' : 'LOCAL FALLBACK'}
                </span>
              </div>
              {!localApiKey && (
                <div className="flex gap-2 items-center">
                  <input 
                    type="password"
                    placeholder="PASTE GEMINI API KEY FOR AI INTELLIGENCE"
                    className="bg-white border border-outline-variant/30 text-[9px] px-2 py-1 flex-grow uppercase tracking-widest rounded-none focus:ring-1 focus:ring-black focus:border-black"
                    onChange={(e) => {
                      const val = e.target.value.trim();
                      if (val) {
                        localStorage.setItem('GEMINI_API_KEY', val);
                        setLocalApiKey(val);
                        addToast('Gemini API Key configured locally.');
                      }
                    }}
                  />
                </div>
              )}
            </div>

            {/* Stylist Conversation area */}
            <div className="flex-grow overflow-y-auto p-6 space-y-4 no-scrollbar">
              {stylistHistory.map((msg, index) => (
                <div 
                  key={index}
                  className={`flex flex-col max-w-[85%] ${msg.sender === 'user' ? 'ml-auto items-end' : 'mr-auto items-start'}`}
                >
                  <span className="font-label-xs text-[8px] text-secondary uppercase tracking-widest mb-1.5">
                    {msg.sender === 'user' ? 'You' : 'Archive Stylist'}
                  </span>
                  <div className={`p-4 border text-[11px] uppercase tracking-wide leading-relaxed ${msg.sender === 'user' ? 'bg-black text-white border-black' : 'bg-neutral-50 text-neutral-800 border-outline-variant/20'}`}>
                    {msg.text}
                  </div>
                </div>
              ))}

              {isStylistLoading && (
                <div className="flex items-center gap-2 text-secondary">
                  <div className="w-1.5 h-1.5 bg-black rounded-full animate-bounce delay-100" />
                  <div className="w-1.5 h-1.5 bg-black rounded-full animate-bounce delay-200" />
                  <div className="w-1.5 h-1.5 bg-black rounded-full animate-bounce delay-300" />
                  <span className="font-label-xs text-[8px] uppercase tracking-widest">Consulting the pattern cut sheets...</span>
                </div>
              )}
            </div>

            {/* Predefined prompt helpers */}
            <div className="px-6 py-2 flex flex-wrap gap-1.5 border-t border-outline-variant/10 bg-neutral-50/50">
              <button 
                onClick={() => { setStylistQuery("How do I style the Staged Wool Coat?"); }}
                className="text-[9px] uppercase tracking-widest bg-white border border-outline-variant/30 hover:border-black px-2 py-1"
              >
                Style Wool Coat
              </button>
              <button 
                onClick={() => { setStylistQuery("What is the design system philosophy?"); }}
                className="text-[9px] uppercase tracking-widest bg-white border border-outline-variant/30 hover:border-black px-2 py-1"
              >
                Philosophy
              </button>
              <button 
                onClick={() => { setStylistQuery("Suggest an outfit for structured street apparel"); }}
                className="text-[9px] uppercase tracking-widest bg-white border border-outline-variant/30 hover:border-black px-2 py-1"
              >
                Structured Outfit
              </button>
            </div>

            {/* Stylist Input Form */}
            <form onSubmit={handleStylistSubmit} className="p-6 border-t border-outline-variant/30 flex gap-2">
              <input 
                type="text" 
                value={stylistQuery}
                onChange={(e) => setStylistQuery(e.target.value)}
                placeholder="ASK ABOUT STYLING OR ARCHIVES..."
                className="flex-grow bg-transparent border border-outline-variant/30 p-3 text-xs focus:ring-1 focus:ring-black focus:border-black rounded-none uppercase tracking-widest placeholder:text-neutral-400"
              />
              <button 
                type="submit" 
                disabled={isStylistLoading}
                className="bg-black text-white px-5 py-3 hover:opacity-85 disabled:opacity-50 transition-opacity rounded-none"
              >
                <ArrowRight className="w-4 h-4" />
              </button>
            </form>

          </div>
        </div>
      )}

    </div>
  );
}
