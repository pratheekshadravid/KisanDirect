import { useEffect, useMemo, useState } from "react";
import {
  ArrowRight, Bell, Check, Coins, FileText, ImagePlus,
  MapPin, MessageCircle, Plus, RefreshCw, Search, Send, Smartphone, Sprout,
  Star, TrendingUp, X,
} from "lucide-react";
import Localized, { useLanguage } from "./Localization.jsx";
import api from "./api.js";

const cropImages = {
  tomato: "photo-1546094096-0df4bcaaa337", spinach: "photo-1576045057995-568f588f82fb",
  onion: "photo-1508747703725-719777637510", apple: "photo-1560806887-1e4cd0b6cbd6",
  grape: "photo-1537640538966-79f369143f8f", coconut: "photo-1550583724-b2692b85b150",
  "spring onion": "photo-1594282486552-05b4d80fbb9f",
};
const imageUrl = (id) => id?.startsWith("data:") || id?.startsWith("http")
  ? id
  : `https://images.unsplash.com/${id || cropImages.spinach}?auto=format&fit=crop&w=800&q=80`;
const money = (amount) => `₹${Number(amount || 0).toLocaleString("en-IN", { maximumFractionDigits: 2 })}`;
const emptyListing = { name: "", quantity: "", unit: "kg", minimum: "1", price: "", reference: "", discountFrom: "", discount: "", harvest: "", location: "", photo: "" };
const fromApiProduct = (item) => ({
  id: item._id, name: item.cropName, price: item.pricePerUnit, stock: item.availableQty, unit: item.unit,
  reference: item.marketRefPrice, discount: item.bulkDiscountPercent, discountFrom: item.bulkDiscountStart,
  minimum: item.minOrderQty, location: item.farmLocation, photo: item.imageUrl || "", soldOut: item.isSoldOut,
  farmer: item.farmerName, farmerId: typeof item.farmerId === "object" ? item.farmerId._id : item.farmerId,
  rating: item.farmerId?.rating || 4, reviewCount: item.farmerId?.reviewCount || 0,
});
const fromMarketplaceApi = (item) => {
  const product = fromApiProduct(item);
  const crop = product.name.toLowerCase();
  const image = Object.keys(cropImages).find((key) => crop.includes(key));
  return {
    ...product,
    farm: product.farmer?.toUpperCase() || "LOCAL FARMER",
    location: product.location || "Location not provided",
    image: product.photo || cropImages[image] || cropImages.spinach,
    rating: `${Number(product.rating).toFixed(1)} / 5 (${product.reviewCount} reviews)`,
  };
};
const paymentFromApi = (details = {}) => ({
  accountName: details.accountHolder || "", accountNumber: details.bankAccount || "",
  ifsc: details.ifscCode || "", upiId: details.upiId || "", qr: details.qrCodeBase64 || "",
  methods: details.enabledMethods?.filter((method) => ["upi", "cash_on_delivery"].includes(method)) || [],
});

function Logo() {
  return <a href="#workspace-top" className="flex items-center gap-2.5 text-stone-900">
    <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-700 text-white"><Sprout size={22} /></span>
    <span className="font-display text-lg font-extrabold tracking-tight">Kisan<span className="text-emerald-700">Direct</span></span>
  </a>;
}

function Header({ name, customer = false, language, onLanguageChange, onLogout, onDeleteAccount }) {
  return <Localized language={language}><header id="workspace-top" className="sticky top-0 z-30 border-b border-stone-200 bg-white/95 backdrop-blur">
    <div className="mx-auto flex min-h-[72px] max-w-[1440px] items-center justify-between gap-3 px-4 sm:px-6 lg:px-8">
      <Logo />
      <div className="flex items-center gap-2 sm:gap-3">
        <select aria-label="Select language" value={language} onChange={(event) => onLanguageChange(event.target.value)} className="rounded-lg border border-stone-200 bg-white px-2 py-2 text-xs font-semibold text-stone-700">
          <option value="en">English</option><option value="kn">ಕನ್ನಡ</option><option value="hi">हिंदी</option>
        </select>
        <span className="hidden text-sm font-semibold text-stone-600 sm:inline">Welcome, <span className="text-stone-900">{name}</span></span>
        {customer && <a href="#recent-orders" className="hidden rounded-lg border border-stone-200 px-3 py-2 text-xs font-bold text-stone-700 hover:bg-stone-50 sm:inline-flex">My orders</a>}
        <button onClick={() => { if (window.confirm("Delete your account and active listings? This cannot be undone.")) onDeleteAccount(); }} className="hidden rounded-lg bg-red-50 px-3 py-2 text-xs font-bold text-red-600 hover:bg-red-100 sm:inline-flex">Delete account</button>
        <button onClick={onLogout} className="rounded-lg px-3 py-2 text-xs font-bold text-stone-600 hover:bg-stone-100">Log out <ArrowRight size={14} className="ml-1 inline" /></button>
      </div>
    </div>
  </header></Localized>;
}

function SectionTitle({ eyebrow, title, detail, action }) {
  const language = useLanguage();
  return <Localized language={language}><div className="mb-5 flex flex-wrap items-end justify-between gap-4">
    <div><p className="text-[11px] font-bold uppercase tracking-[.15em] text-emerald-700">{eyebrow}</p><h2 className="mt-1 font-display text-xl font-extrabold tracking-tight text-stone-900 sm:text-2xl">{title}</h2>{detail && <p className="mt-1 text-sm text-stone-500">{detail}</p>}</div>
    {action}
  </div></Localized>;
}

function RefreshButton({ children = "Refresh", onClick }) {
  const language = useLanguage();
  return <Localized language={language}><button onClick={onClick} className="inline-flex items-center gap-1.5 rounded-lg border border-stone-200 bg-white px-3 py-2 text-xs font-bold text-stone-600 transition hover:border-emerald-200 hover:text-emerald-800"><RefreshCw size={13} />{children}</button></Localized>;
}

function SellerWorkspace({ user, language, onLanguageChange, paymentDetails, setPaymentDetails, onLogout, onDeleteAccount }) {
  const [products, setProducts] = useState([]);
  const [listing, setListing] = useState(emptyListing);
  const [editing, setEditing] = useState(null);
  const [notice, setNotice] = useState("");
  const [photo, setPhoto] = useState("");
  const [paymentSaved, setPaymentSaved] = useState(false);
  const [removePaymentQr, setRemovePaymentQr] = useState(false);
  const [reply, setReply] = useState("");
  const [chatMessages, setChatMessages] = useState([]);
  const [conversations, setConversations] = useState([]);
  const [activeConversation, setActiveConversation] = useState(null);
  const [sellerOrders, setSellerOrders] = useState([]);
  const [bookings, setBookings] = useState([]);
  const [notifications, setNotifications] = useState([]);
  const [listingImageFile, setListingImageFile] = useState(null);
  const [paymentQrFile, setPaymentQrFile] = useState(null);
  const [cropDoctorOpen, setCropDoctorOpen] = useState(false);
  const [cropDoctorInput, setCropDoctorInput] = useState("");
  const [cropDoctorImage, setCropDoctorImage] = useState(null);
  const [cropDoctorMessages, setCropDoctorMessages] = useState([]);
  const [cropDoctorBusy, setCropDoctorBusy] = useState(false);

  const updateListing = (key, value) => setListing((current) => ({ ...current, [key]: value }));
  const refreshSellerData = async () => {
    try {
      const [productRows, orderRows, bookingRows, notificationRows, paymentRow, conversationRows] = await Promise.all([
        api.get(`/products?farmerId=${user._id}&includeSoldOut=true`),
        api.get("/orders"),
        api.get("/bookings"),
        api.get("/notifications"),
        api.get("/seller/payment-details"),
        api.get("/messages"),
      ]);
      setProducts(productRows.map(fromApiProduct));
      setSellerOrders(orderRows);
      setBookings(bookingRows);
      setNotifications(notificationRows);
      setConversations(conversationRows);
      setPaymentDetails(paymentFromApi(paymentRow));
    } catch (error) {
      setNotice(error.message);
    }
  };

  useEffect(() => {
    refreshSellerData();
  }, [user._id]);

  const publishListing = async (event) => {
    event.preventDefault();
    const body = new FormData();
    body.append("cropName", listing.name.trim());
    body.append("availableQty", listing.quantity);
    body.append("unit", listing.unit);
    body.append("minOrderQty", listing.minimum);
    body.append("pricePerUnit", listing.price);
    body.append("marketRefPrice", listing.reference || "0");
    body.append("bulkDiscountStart", listing.discountFrom || "0");
    body.append("bulkDiscountPercent", listing.discount || "0");
    if (listing.harvest) body.append("harvestDate", listing.harvest);
    body.append("farmLocation", listing.location);
    if (listingImageFile) body.append("cropImage", listingImageFile);
    else if (listing.photo) body.append("imageUrl", listing.photo);
    try {
      const saved = editing
        ? await api.patch(`/products/${editing}`, body)
        : await api.post("/products", body);
      const product = fromApiProduct(saved);
      setProducts((current) => editing
        ? current.map((item) => item.id === editing ? product : item)
        : [product, ...current]);
      setNotice(`${product.name} listing ${editing ? "updated" : "published"}.`);
      setEditing(null);
      setListing(emptyListing);
      setPhoto("");
      setListingImageFile(null);
      window.setTimeout(() => setNotice(""), 3000);
    } catch (error) {
      setNotice(error.message);
    }
  };
  const editProduct = (product) => {
    setEditing(product.id);
    setPhoto(product.photo || "");
    setListingImageFile(null);
    setListing({ ...emptyListing, name: product.name, quantity: String(product.stock), unit: product.unit, minimum: String(product.minimum), price: String(product.price), reference: product.reference ? String(product.reference) : "", discountFrom: product.discountFrom ? String(product.discountFrom) : "", discount: product.discount ? String(product.discount) : "", location: product.location });
    document.getElementById("listing-form")?.scrollIntoView({ behavior: "smooth", block: "start" });
  };
  const selectConversation = async (item) => {
    setActiveConversation(item);
    try {
      const rows = await api.get(`/messages/${item.partnerId}?productId=${item.productId}`);
      setChatMessages(rows.map((message) => ({
        senderId: String(message.senderId) === String(user._id) ? user._id : item.partnerId,
        text: message.text,
        time: new Date(message.createdAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
      })));
    } catch (error) {
      setNotice(error.message);
    }
  };
  const sendReply = async (event) => {
    event.preventDefault();
    if (!reply.trim() || !activeConversation) return;
    try {
      await api.post("/messages", {
        productId: activeConversation.productId,
        receiverId: activeConversation.partnerId,
        text: reply.trim(),
      });
      setChatMessages((current) => [...current, { senderId: user._id, text: reply.trim(), time: "Now" }]);
      setReply("");
    } catch (error) {
      setNotice(error.message);
    }
  };
  const askCropDoctor = async (event) => {
    event.preventDefault();
    if ((!cropDoctorInput.trim() && !cropDoctorImage) || cropDoctorBusy) return;
    const history = cropDoctorMessages.map((message) => ({
      role: message.from === "user" ? "user" : "model",
      parts: [{ text: message.text }],
    }));
    const question = cropDoctorInput.trim();
    setCropDoctorMessages((current) => [...current, ...(question ? [{ from: "user", text: question }] : [])]);
    setCropDoctorBusy(true);
    const body = new FormData();
    body.append("message", question);
    body.append("role", "farmer");
    body.append("language", language === "kn" ? "Kannada" : language === "hi" ? "Hindi" : "English");
    body.append("history", JSON.stringify(history));
    if (cropDoctorImage) body.append("cropImage", cropDoctorImage);
    try {
      const { text } = await api.post("/ai/assist", body);
      setCropDoctorMessages((current) => [...current, { from: "assistant", text }]);
      setCropDoctorInput("");
      setCropDoctorImage(null);
    } catch (error) {
      setNotice(error.message);
    } finally {
      setCropDoctorBusy(false);
    }
  };

  return <Localized language={language}><div className="min-h-screen bg-stone-50">
    <Header name={user.farmName || user.fullName} language={language} onLanguageChange={onLanguageChange} onLogout={onLogout} onDeleteAccount={onDeleteAccount} />
    <main className="mx-auto max-w-[1440px] space-y-8 px-4 py-8 sm:px-6 lg:px-8 lg:py-10">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div><p className="text-xs font-extrabold uppercase tracking-[.18em] text-emerald-700">Seller workspace</p><h1 className="mt-2 font-display text-3xl font-extrabold tracking-tight text-stone-900 sm:text-4xl">Your farm at a glance</h1><p className="mt-2 text-sm text-stone-500">Manage your produce and make informed pricing decisions.</p></div>
        <button onClick={() => setCropDoctorOpen(true)} className="rounded-lg bg-emerald-700 px-4 py-2.5 text-xs font-bold text-white hover:bg-emerald-800"><Sprout size={15} className="mr-1 inline" />Ask AI Crop Doctor</button>
        <span className="rounded-full bg-emerald-50 px-3.5 py-2 text-xs font-bold text-emerald-800">• Market reference</span>
      </div>

      <section className="grid gap-4 md:grid-cols-3">
        {[
          { title: "Active crop listings", value: products.filter((p) => !p.soldOut).length, hint: "Available to customers", icon: Sprout, color: "bg-emerald-50 text-emerald-700" },
          { title: "Customer orders", value: sellerOrders.length, hint: "Orders for your produce", icon: FileText, color: "bg-amber-50 text-amber-700" },
          { title: "Illustrative mandi rate", value: "₹24 / kg", hint: "Tomatoes · sample only", icon: TrendingUp, color: "bg-blue-50 text-blue-700" },
        ].map(({ title, value, hint, icon: Icon, color }) => <article key={title} className="rounded-xl border border-stone-200 bg-white p-5"><div className="flex items-center justify-between"><p className="text-sm font-semibold text-stone-600">{title}</p><span className={`flex h-10 w-10 items-center justify-center rounded-xl ${color}`}><Icon size={20} /></span></div><p className="mt-4 font-display text-3xl font-extrabold text-stone-900">{value}</p><p className="mt-1 text-xs text-stone-500">{hint}</p></article>)}
      </section>

      <section className="grid items-start gap-5 lg:grid-cols-[.8fr_1.7fr]">
        <article className="rounded-xl border border-stone-200 bg-white p-5 sm:p-6">
          <SectionTitle eyebrow="Reference only" title="Illustrative mandi references" detail="Sample benchmark prices" />
          <div className="overflow-hidden rounded-lg border border-stone-200"><table className="w-full text-left text-sm"><thead className="bg-stone-50 text-[10px] font-bold uppercase tracking-wide text-stone-500"><tr><th className="px-3 py-3">Produce</th><th className="px-3 py-3 text-right">Reference rate</th></tr></thead><tbody className="divide-y divide-stone-100">{[["Tomatoes", 24], ["Wheat", 32], ["Potatoes", 18], ["Onions", 28]].map(([crop, rate]) => <tr key={crop}><td className="px-3 py-3 font-semibold text-stone-800">{crop}</td><td className="px-3 py-3 text-right font-bold text-emerald-800">₹{rate} / kg</td></tr>)}</tbody></table></div>
          <p className="mt-3 text-[11px] leading-5 text-stone-500">Prices are illustrative references and may vary by mandi, grade, and date.</p>
        </article>
        <article id="listing-form" className="scroll-mt-24 rounded-xl border border-stone-200 bg-white p-5 sm:p-6">
          <SectionTitle eyebrow="Share your harvest" title={editing ? "Edit produce listing" : "List new produce"} detail="Set your price and market reference, offer a bulk discount, and upload a real crop photo for buyers." />
          <form onSubmit={publishListing} className="grid gap-x-4 gap-y-3 sm:grid-cols-2">
            {[
              ["name", "Crop name *", "e.g. Fresh tomatoes", "text", true],
              ["quantity", "Available quantity *", "e.g. 200", "number", true],
              ["minimum", "Minimum order quantity *", "1", "number", true],
              ["price", "Your price per unit (₹) *", "e.g. 24", "number", true],
              ["reference", "Your market reference per unit (₹)", "Optional farmer-provided reference", "number", false],
              ["discountFrom", "Bulk discount starts at", "Minimum quantity", "number", false],
              ["discount", "Bulk discount (%)", "e.g. 5", "number", false],
              ["harvest", "Harvest date (choose or type)", "", "date", false],
              ["location", "Farm location", "Village, district", "text", false],
            ].map(([key, label, placeholder, type, required]) => <label key={key} className="block"><span className="label">{label}</span><input type={type} required={required} min={type === "number" ? (key === "minimum" ? "1" : "0") : undefined} step={type === "number" ? "any" : undefined} value={listing[key]} onChange={(event) => updateListing(key, event.target.value)} placeholder={placeholder} className="field" /></label>)}
            <label className="block"><span className="label">Unit</span><select value={listing.unit} onChange={(event) => updateListing("unit", event.target.value)} className="field"><option>kg</option><option>gram</option><option>unit</option><option>dozen</option><option>quintal</option></select></label>
            <label className="block"><span className="label">Upload crop photo (JPEG, PNG, or WebP; up to 5 MB)</span><input type="file" accept="image/jpeg,image/png,image/webp" className="field file:mr-2 file:rounded-md file:border-0 file:bg-emerald-50 file:px-2 file:py-1 file:text-xs file:font-bold file:text-emerald-800" onChange={(event) => { const file = event.target.files?.[0]; if (file && file.size <= 5 * 1024 * 1024) { setListingImageFile(file); setPhoto(URL.createObjectURL(file)); } else if (file) setNotice("Choose an image up to 5 MB."); }} /></label>
            <label className="block sm:col-span-2"><span className="label">Or use an image URL</span><input type="url" value={listing.photo} onChange={(event) => { updateListing("photo", event.target.value); setListingImageFile(null); setPhoto(event.target.value); }} placeholder="https://example.com/crop.jpg" className="field" /></label>
            {notice && <p role="status" className="sm:col-span-2 rounded-lg bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-800">{notice}</p>}
            <div className="flex gap-2 sm:col-span-2"><button type="submit" className="inline-flex flex-1 items-center justify-center gap-2 rounded-lg bg-emerald-700 px-4 py-3 text-sm font-bold text-white transition hover:bg-emerald-800"><Plus size={17} />{editing ? "Save changes" : "Publish listing"}</button>{editing && <button type="button" onClick={() => { setEditing(null); setListing(emptyListing); setPhoto(""); }} className="rounded-lg border border-stone-200 px-4 text-sm font-bold text-stone-600">Cancel</button>}</div>
          </form>
        </article>
      </section>

      <section>
        <SectionTitle eyebrow="Your inventory" title="My product listings" detail="Keep your stock and pricing up to date." action={<RefreshButton onClick={() => setNotice("Your listings are up to date.")} />} />
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {products.map((product) => <article key={product.id} className="overflow-hidden rounded-xl border border-stone-200 bg-white">
            <div className="relative flex h-36 items-center justify-center overflow-hidden bg-emerald-50">{product.photo ? <img src={product.photo} alt={product.name} className="h-full w-full object-cover" /> : <Sprout className="text-emerald-300" size={44} />}<span className={`absolute right-3 top-3 rounded-full px-2.5 py-1 text-[10px] font-bold ${product.soldOut ? "bg-red-50 text-red-600" : "bg-emerald-50 text-emerald-800"}`}>{product.soldOut ? "Sold out" : "Active"}</span></div>
            <div className="p-4"><div className="flex items-start justify-between"><div><h3 className="font-display text-lg font-extrabold text-stone-900">{product.name}</h3><p className="mt-1 text-xs text-stone-500">{product.location || "Farm location not set"}</p></div><p className="font-display text-lg font-extrabold text-emerald-800">{money(product.price)} <span className="text-xs font-medium text-stone-500">/ {product.unit}</span></p></div>
              <div className="mt-4 space-y-1.5 border-t border-stone-100 pt-3 text-xs text-stone-600"><p>{Number(product.stock).toFixed(3)} {product.unit} available · Minimum order: {product.minimum} {product.unit}</p>{product.reference > 0 && <p>Farmer market reference: {money(product.reference)} / {product.unit}</p>}{product.discount > 0 && <p>{Number(product.discount).toFixed(2)}% off from {Number(product.discountFrom).toFixed(3)} {product.unit}</p>}</div>
              <div className="mt-4 grid grid-cols-3 gap-2"><button onClick={() => editProduct(product)} className="rounded-lg border border-stone-200 px-2 py-2 text-[10px] font-bold text-stone-700 hover:bg-stone-50">Edit listing</button><button onClick={async () => { try { const updated = await api.patch(`/products/${product.id}`, { isSoldOut: !product.soldOut }); setProducts((current) => current.map((item) => item.id === product.id ? fromApiProduct(updated) : item)); } catch (error) { setNotice(error.message); } }} className="rounded-lg bg-emerald-50 px-2 py-2 text-[10px] font-bold text-emerald-800">{product.soldOut ? "Restock" : "Mark sold out"}</button><button onClick={async () => { if (!window.confirm(`Delete ${product.name}?`)) return; try { await api.delete(`/products/${product.id}`); setProducts((current) => current.filter((item) => item.id !== product.id)); } catch (error) { setNotice(error.message); } }} className="rounded-lg bg-red-50 px-2 py-2 text-[10px] font-bold text-red-600">Delete listing</button></div>
            </div>
          </article>)}
        </div>
      </section>

      <section className="space-y-5">
        <article className="rounded-xl border border-stone-200 bg-white p-5 sm:p-6"><SectionTitle eyebrow="Orders" title="Orders for your produce" detail="Customer orders placed from the marketplace." action={<RefreshButton onClick={refreshSellerData}>Refresh orders</RefreshButton>} />{sellerOrders.length ? <div className="space-y-3">{sellerOrders.map((order) => <div key={order._id} className="rounded-lg border border-stone-100 bg-stone-50 p-4 text-xs"><div className="flex flex-wrap justify-between gap-2"><strong>{order.customerName} · {money(order.grandTotal)}</strong><span>{order.status} · {new Date(order.createdAt).toLocaleDateString()}</span></div>{order.paymentMethod && <p className="mt-1 text-stone-500">Payment: {order.paymentMethod === "cash_on_delivery" ? "Cash on delivery" : "UPI"}</p>}<p className="mt-2 text-stone-600">{order.items.map((item) => `${item.cropName} (${item.quantity} ${item.unit})`).join(", ")}</p></div>)}</div> : <p className="rounded-lg bg-stone-50 p-5 text-center text-sm text-stone-500">No customer orders yet. Your published produce can be discovered in the marketplace.</p>}</article>
        <article className="rounded-xl border border-stone-200 bg-white p-5 sm:p-6"><SectionTitle eyebrow="Plan ahead" title="Advance bulk bookings" detail="Approve requests for future harvests or decline bookings you cannot fulfill." action={<RefreshButton onClick={refreshSellerData}>Refresh bookings</RefreshButton>} />{bookings.length ? <div className="space-y-3">{bookings.map((booking) => <div key={booking._id} className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-stone-100 bg-stone-50 p-4 text-xs"><div><strong>{booking.customerName} · {booking.cropName}</strong><p className="mt-1 text-stone-500">{booking.requestedQty} {booking.unit} · Expected {new Date(booking.expectedHarvestDate).toLocaleDateString()} · {booking.status}</p></div>{booking.status === "Pending" && <div className="flex gap-2"><button onClick={async () => { try { await api.patch(`/bookings/${booking._id}`, { status: "Approved" }); await refreshSellerData(); } catch (error) { setNotice(error.message); } }} className="rounded-lg bg-emerald-700 px-3 py-2 font-bold text-white">Approve</button><button onClick={async () => { try { await api.patch(`/bookings/${booking._id}`, { status: "Declined" }); await refreshSellerData(); } catch (error) { setNotice(error.message); } }} className="rounded-lg bg-red-50 px-3 py-2 font-bold text-red-600">Decline</button></div>}</div>)}</div> : <p className="rounded-lg bg-stone-50 p-5 text-center text-sm text-stone-500">No advance booking requests yet.</p>}</article>
      </section>

      <section className="grid gap-5 lg:grid-cols-2">
        <article className="rounded-xl border border-stone-200 bg-white p-5 sm:p-6"><SectionTitle eyebrow="Updates" title="Notifications" action={<button onClick={refreshSellerData} className="text-xs font-bold text-emerald-700">Refresh</button>} />{notifications.length ? <div className="space-y-2">{notifications.map((item) => <div key={item._id} className="flex items-center gap-3 rounded-lg bg-emerald-50/70 p-4 text-sm text-stone-700"><Bell size={18} className="shrink-0 text-emerald-700" />{item.message}<time className="ml-auto whitespace-nowrap text-[10px] text-stone-400">{new Date(item.createdAt).toLocaleDateString()}</time></div>)}</div> : <div className="flex items-center gap-3 rounded-lg bg-emerald-50/70 p-4 text-sm text-stone-700"><Bell size={18} className="text-emerald-700" />Your farm profile is ready. Keep listings and harvest availability up to date.</div>}</article>
        <article className="rounded-xl border border-stone-200 bg-white p-5 sm:p-6"><SectionTitle eyebrow="Payout setup" title="How customers can pay you" detail="Add a payment QR code, UPI ID, or bank transfer details. Shared with signed-in customers." /><form onSubmit={async (event) => {
          event.preventDefault();
          const body = new FormData();
          body.append("accountHolder", paymentDetails.accountName || "");
          body.append("bankAccount", paymentDetails.accountNumber || "");
          body.append("ifscCode", paymentDetails.ifsc || "");
          body.append("upiId", paymentDetails.upiId || "");
          body.append("enabledMethods", JSON.stringify(paymentDetails.methods));
          body.append("removeQrCode", String(removePaymentQr));
          if (paymentQrFile) body.append("paymentQr", paymentQrFile);
          try {
            const result = await api.put("/seller/payment-details", body);
            setPaymentDetails(paymentFromApi(result));
            setPaymentQrFile(null);
            setPaymentSaved(true);
          } catch (error) { setNotice(error.message); }
        }} className="grid gap-3 sm:grid-cols-2">
          {[["Account holder name", "accountName", "Farm or account holder name"], ["Bank account number", "accountNumber", "Account number"], ["IFSC code", "ifsc", "e.g. HDFC0001234"], ["UPI ID", "upiId", "name@bank"]].map(([label, field, placeholder]) => <label key={label} className="block"><span className="label">{label}</span><input required={field === "accountName" || (field === "upiId" && paymentDetails.methods.includes("upi"))} pattern={field === "upiId" ? "[A-Za-z0-9._-]{2,256}@[A-Za-z0-9.-]{2,64}" : undefined} value={paymentDetails[field]} onChange={(event) => setPaymentDetails((current) => ({ ...current, [field]: event.target.value }))} placeholder={placeholder} className="field" /></label>)}
          <fieldset className="sm:col-span-2"><legend className="label">Payment methods customers can use</legend><div className="flex flex-wrap gap-x-5 gap-y-2">{[["upi", "Accept UPI payments"], ["cash_on_delivery", "Accept cash on delivery"]].map(([method, label]) => <label key={method} className="flex items-center gap-2 text-xs text-stone-600"><input type="checkbox" checked={paymentDetails.methods.includes(method)} onChange={(event) => setPaymentDetails((current) => ({ ...current, methods: event.target.checked ? [...current.methods, method] : current.methods.filter((item) => item !== method) }))} className="accent-emerald-700" />{label}</label>)}</div></fieldset>
          <label className="block sm:col-span-2"><span className="label">Upload payment QR (JPEG, PNG, or WebP; up to 5 MB)</span><input type="file" accept="image/jpeg,image/png,image/webp" className="field file:mr-2 file:rounded-md file:border-0 file:bg-emerald-50 file:px-2 file:py-1 file:text-xs file:font-bold file:text-emerald-800" onChange={(event) => { const file = event.target.files?.[0]; if (!file) return; if (file.size > 5 * 1024 * 1024) { setNotice("Choose an image up to 5 MB."); return; } setPaymentQrFile(file); setPaymentDetails((current) => ({ ...current, qr: URL.createObjectURL(file) })); }} /></label>
          {paymentDetails.qr && <img src={paymentDetails.qr} alt="Payment QR uploaded" className="h-28 w-28 rounded-lg border border-stone-200 object-contain" />}
          <label className="flex items-center gap-2 text-xs text-stone-600 sm:col-span-2"><input type="checkbox" checked={removePaymentQr} onChange={(event) => setRemovePaymentQr(event.target.checked)} className="accent-emerald-700" />Remove the saved QR code</label>
          {paymentSaved && <p role="status" className="text-xs font-bold text-emerald-700 sm:col-span-2"><Check size={14} className="mr-1 inline" />Payment details saved.</p>}
          <button className="rounded-lg bg-emerald-700 px-4 py-2.5 text-xs font-bold text-white hover:bg-emerald-800 sm:col-span-2">Save payment details</button>
        </form></article>
      </section>

      <section className="overflow-hidden rounded-xl border border-stone-200 bg-white">
        <div className="p-5 sm:p-6"><SectionTitle eyebrow="Direct conversations" title="Customer messages" detail="Reply to questions and negotiate prices directly with buyers." /></div>
        <div className="grid min-h-[310px] border-t border-stone-200 md:grid-cols-[280px_1fr]">
          <div className="border-b border-stone-200 bg-stone-50 p-3 md:border-b-0 md:border-r">{conversations.map((item) => <button key={`${item.partnerId}-${item.productId}`} onClick={() => selectConversation(item)} className={`mb-2 flex w-full items-center gap-3 rounded-lg p-3 text-left ${activeConversation === item ? "bg-white shadow-sm" : "hover:bg-white"}`}><span className="flex h-9 w-9 items-center justify-center rounded-full bg-emerald-100 text-xs font-bold text-emerald-800">{item.partnerName?.slice(0, 2).toUpperCase()}</span><span className="min-w-0"><strong className="block truncate text-xs text-stone-800">{item.partnerName}</strong><small className="text-stone-500">{item.cropName} · {item.latestMessage}</small></span></button>)}{!conversations.length && <p className="p-3 text-xs text-stone-500">No conversations yet.</p>}</div>
          <div className="flex min-h-[310px] flex-col"><div className="border-b border-stone-100 p-4 text-sm font-bold text-stone-800">{activeConversation?.partnerName || "Select a conversation"}</div><div className="flex-1 space-y-3 p-4">{chatMessages.map((message, index) => <div key={`${message.time}-${index}`} className={`max-w-[80%] rounded-xl p-3 text-xs leading-5 ${String(message.senderId) === String(user._id) ? "ml-auto bg-emerald-700 text-white" : "bg-stone-100 text-stone-700"}`}><p>{message.text}</p><small className="mt-1 block opacity-65">{message.time}</small></div>)}</div><form onSubmit={sendReply} className="flex gap-2 border-t border-stone-100 p-3"><input disabled={!activeConversation} value={reply} onChange={(event) => setReply(event.target.value)} placeholder="Write a reply" className="field" /><button disabled={!activeConversation} className="rounded-lg bg-emerald-700 px-4 text-white hover:bg-emerald-800 disabled:bg-stone-300" aria-label="Send reply"><Send size={16} /></button></form></div>
        </div>
      </section>
    </main>
    {cropDoctorOpen && <div className="fixed inset-0 z-[60] flex items-center justify-center bg-stone-950/45 p-4"><div role="dialog" aria-modal="true" className="flex max-h-[85vh] w-full max-w-xl flex-col overflow-hidden rounded-2xl bg-white shadow-2xl"><div className="flex items-center justify-between bg-emerald-800 p-4 text-white"><div><h2 className="font-bold">Ask AI Crop Doctor</h2><p className="text-xs text-emerald-100">Describe symptoms or attach a crop photo.</p></div><button onClick={() => setCropDoctorOpen(false)} aria-label="Close AI Crop Doctor"><X size={18} /></button></div><div className="flex-1 space-y-3 overflow-y-auto bg-stone-50 p-4">{cropDoctorMessages.map((message, index) => <p key={index} className={`max-w-[90%] whitespace-pre-wrap rounded-xl p-3 text-xs leading-5 ${message.from === "user" ? "ml-auto bg-emerald-700 text-white" : "bg-white text-stone-700"}`}>{message.text}</p>)}{cropDoctorBusy && <p className="text-xs text-stone-500">Analyzing…</p>}</div><form onSubmit={askCropDoctor} className="flex items-center gap-2 border-t p-3"><label className="cursor-pointer rounded-lg p-2 text-emerald-700"><ImagePlus size={18} /><input type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" onChange={(event) => setCropDoctorImage(event.target.files?.[0] || null)} /></label><input value={cropDoctorInput} onChange={(event) => setCropDoctorInput(event.target.value)} placeholder="Describe crop symptoms…" className="field min-w-0" /><button disabled={cropDoctorBusy} className="rounded-lg bg-emerald-700 px-3 py-2 text-white disabled:opacity-50"><Send size={16} /></button></form>{cropDoctorImage && <p className="px-4 pb-3 text-[10px] text-stone-500">Attached: {cropDoctorImage.name}</p>}</div></div>}
  </div></Localized>;
}

function CustomerWorkspace({ user, language, onLanguageChange, paymentDetails, setPaymentDetails, onLogout, onDeleteAccount }) {
  const [marketplace, setMarketplace] = useState([]);
  const [basket, setBasket] = useState({});
  const [quantities, setQuantities] = useState({});
  const [search, setSearch] = useState("");
  const [orders, setOrders] = useState([]);
  const [bookings, setBookings] = useState([]);
  const [notifications, setNotifications] = useState([]);
  const [bookingProduct, setBookingProduct] = useState(null);
  const [paymentProduct, setPaymentProduct] = useState(null);
  const [selectedSellerDetails, setSelectedSellerDetails] = useState(null);
  const [chatProduct, setChatProduct] = useState(null);
  const [chatInput, setChatInput] = useState("");
  const [chatMessages, setChatMessages] = useState([]);
  const [notice, setNotice] = useState("");
  const [checkout, setCheckout] = useState(null);
  const [selectedMethod, setSelectedMethod] = useState(paymentDetails.methods[0] || "");
  const [clock, setClock] = useState(Date.now());

  const refreshCustomerData = async () => {
    try {
      const [productRows, orderRows, bookingRows, notificationRows] = await Promise.all([
        api.get("/products?includeSoldOut=true"),
        api.get("/orders"),
        api.get("/bookings"),
        api.get("/notifications"),
      ]);
      setMarketplace(productRows.map(fromMarketplaceApi));
      setOrders(orderRows);
      setBookings(bookingRows);
      setNotifications(notificationRows);
    } catch (error) {
      setNotice(error.message);
    }
  };

  useEffect(() => {
    refreshCustomerData();
  }, []);

  const visible = useMemo(() => marketplace.filter((item) => `${item.name} ${item.farm} ${item.location}`.toLowerCase().includes(search.toLowerCase())), [marketplace, search]);
  const basketLines = marketplace.filter((item) => basket[item.id] > 0);
  const basketGroups = [...basketLines.reduce((groups, product) => {
    const farmerId = String(product.farmerId);
    if (!groups.has(farmerId)) groups.set(farmerId, []);
    groups.get(farmerId).push(product);
    return groups;
  }, new Map())];
  const subtotal = basketLines.reduce((sum, item) => sum + item.price * basket[item.id], 0);
  const discount = basketLines.reduce((sum, item) => sum + (item.discount && basket[item.id] >= item.discountFrom ? item.price * basket[item.id] * item.discount / 100 : 0), 0);
  const unitCount = Object.values(basket).reduce((sum, quantity) => sum + quantity, 0);
  const checkoutLines = checkout?.items.map(({ id, quantity }) => {
    const product = marketplace.find((item) => item.id === id);
    return product ? { product, quantity } : null;
  }).filter(Boolean) || [];
  const checkoutSubtotal = checkoutLines.reduce((sum, line) => sum + line.product.price * line.quantity, 0);
  const checkoutDiscount = checkoutLines.reduce((sum, line) => sum + (line.product.discount && line.quantity >= line.product.discountFrom ? line.product.price * line.quantity * line.product.discount / 100 : 0), 0);
  const secondsLeft = checkout ? Math.max(0, Math.ceil((checkout.expiresAt - clock) / 1000)) : 0;
  const formattedTime = `${String(Math.floor(secondsLeft / 60)).padStart(2, "0")}:${String(secondsLeft % 60).padStart(2, "0")}`;

  useEffect(() => {
    if (!checkout) return undefined;
    const timer = window.setInterval(() => setClock(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, [checkout]);

  useEffect(() => {
    if (paymentDetails.methods.length && !paymentDetails.methods.includes(selectedMethod)) {
      setSelectedMethod(paymentDetails.methods[0]);
    }
  }, [paymentDetails.methods, selectedMethod]);

  const addToBasket = (product) => {
    const requested = Math.max(Number(quantities[product.id]) || product.minimum, product.minimum);
    const available = product.stock - (basket[product.id] || 0);
    if (available < requested) {
      setNotice(`Only ${Math.max(available, 0)} ${product.unit} of ${product.name} is available.`);
      window.setTimeout(() => setNotice(""), 3000);
      return;
    }
    setBasket((current) => ({ ...current, [product.id]: (current[product.id] || 0) + requested }));
  };
  const startCheckout = async (lines) => {
    if (!lines.length) return;
    try {
      const { paymentDetails: sellerPayment } = await api.get(`/seller/payment-details/${lines[0].product.farmerId}`);
      const availablePayment = paymentFromApi(sellerPayment);
      setPaymentDetails(availablePayment);
      setSelectedMethod(availablePayment.methods[0] || "");
    } catch (error) {
      setNotice(error.message);
      return;
    }
    setClock(Date.now());
    setCheckout({
      items: lines.map((line) => ({ id: line.product.id, quantity: line.quantity })),
      expiresAt: Date.now() + 10 * 60 * 1000,
    });
  };
  const completePayment = async () => {
    if (!checkout || Date.now() >= checkout.expiresAt || !paymentDetails.methods.includes(selectedMethod)) {
      setClock(Date.now());
      return;
    }
    try {
      const { orders: placedOrders } = await api.post("/orders", {
        items: checkout.items.map(({ id, quantity }) => ({ productId: id, quantity })),
        paymentMethod: selectedMethod,
      });
      setOrders((current) => [...placedOrders, ...current]);
      setBasket((current) => {
        const remainingBasket = { ...current };
        checkout.items.forEach(({ id, quantity }) => {
          remainingBasket[id] = Math.max(0, (remainingBasket[id] || 0) - quantity);
        });
        return remainingBasket;
      });
      setCheckout(null);
      await refreshCustomerData();
      setNotice("Order recorded as pending. This demo does not verify payment.");
      window.setTimeout(() => setNotice(""), 5000);
    } catch (error) {
      setNotice(error.message);
    }
  };
  const openCustomerChat = async (product) => {
    setChatProduct(product);
    setChatMessages([]);
    try {
      const rows = await api.get(`/messages/${product.farmerId}?productId=${product.id}`);
      setChatMessages(rows.map((message) => ({
        from: String(message.senderId) === String(user._id) ? "buyer" : "farmer",
        text: message.text,
      })));
    } catch (error) {
      setNotice(error.message);
    }
  };
  const openPaymentDetails = async (product) => {
    setPaymentProduct(product);
    setSelectedSellerDetails(null);
    setPaymentDetails({ accountName: "", accountNumber: "", ifsc: "", upiId: "", qr: "", methods: [] });
    try {
      const result = await api.get(`/seller/payment-details/${product.farmerId}`);
      setSelectedSellerDetails(result);
      setPaymentDetails(paymentFromApi(result.paymentDetails));
    } catch (error) {
      setNotice(error.message);
    }
  };
  const sendChat = async (event) => {
    event.preventDefault();
    if (!chatInput.trim()) return;
    try {
      const message = await api.post("/messages", {
        productId: chatProduct.id, receiverId: chatProduct.farmerId, text: chatInput.trim(),
      });
      setChatMessages((current) => [...current, { from: "buyer", text: message.text }]);
      setChatInput("");
    } catch (error) {
      setNotice(error.message);
    }
  };

  return <Localized language={language}><div className="min-h-screen bg-stone-50">
    <Header name={user.fullName} customer language={language} onLanguageChange={onLanguageChange} onLogout={onLogout} onDeleteAccount={onDeleteAccount} />
    <main className="mx-auto max-w-[1440px] space-y-7 px-4 py-6 sm:px-6 lg:px-8">
      <section className="overflow-hidden rounded-2xl bg-emerald-800 px-6 py-10 text-white sm:px-10 sm:py-12">
        <p className="text-xs font-bold uppercase tracking-[.18em] text-emerald-200">Direct from local farms</p><h1 className="mt-3 max-w-2xl font-display text-3xl font-extrabold tracking-tight sm:text-5xl">Fresh harvest, fair prices.</h1><p className="mt-4 max-w-3xl text-sm leading-6 text-emerald-50/80 sm:text-base">Browse produce currently available from farmers. Seller-uploaded photos appear when available, with representative crop photos shown for listings without one.</p>
      </section>
      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
        <section>
          <SectionTitle eyebrow="Farmer-direct marketplace" title="Available produce" detail="Farmer-provided prices and market references." />
          <p className="mb-4 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2.5 text-xs leading-5 text-amber-900">Market reference prices are entered and updated by farmers; they are not independently verified live market-feed data.</p>
          <div className="mb-4 flex gap-2"><div className="relative flex-1"><Search className="absolute left-3 top-3 text-stone-400" size={16} /><input value={search} onChange={(event) => setSearch(event.target.value)} className="field pl-10" placeholder="Search crops or location..." /></div><RefreshButton onClick={refreshCustomerData} /></div>
          {notice && <div role="status" className="mb-4 rounded-lg bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-800">{notice}</div>}
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {visible.map((product) => {
              const remainingStock = Math.max(0, product.stock - (basket[product.id] || 0));
              const outOfStock = product.soldOut || remainingStock === 0;
              return <article key={product.id} className="overflow-hidden rounded-xl border border-stone-200 bg-white shadow-sm">
              <div className="relative h-40 bg-emerald-50"><img src={imageUrl(product.image)} alt={product.name} className="h-full w-full object-cover" loading="lazy" /><span className="absolute left-3 top-3 rounded-full bg-white/95 px-2.5 py-1 text-[9px] font-extrabold tracking-wide text-emerald-800">{product.farm}</span>{outOfStock && <span className="absolute inset-x-0 bottom-0 bg-red-50/95 px-3 py-2 text-center text-[10px] font-extrabold text-red-600">OUT OF STOCK · Restock or advance booking may be available</span>}</div>
              <div className="p-4"><h3 className="font-display text-lg font-extrabold text-stone-900">{product.name}</h3><p className="mt-1 flex items-center gap-1 text-xs text-stone-500"><MapPin size={13} />{product.location} · {outOfStock ? "Out of stock" : `${remainingStock} ${product.unit} available`}</p>
                <div className="mt-3 flex items-end justify-between gap-2"><p className="font-display text-xl font-extrabold text-emerald-800">{money(product.price)}<span className="ml-1 text-xs font-medium text-stone-500">/ {product.unit}</span></p><p className="text-right text-[10px] text-stone-500">Farmer market ref.<br /><b>{money(product.reference)} / {product.unit}</b></p></div>
                {product.discount > 0 && <p className="mt-2 inline-flex rounded-full bg-amber-100 px-2.5 py-1 text-[10px] font-bold text-amber-800">{product.discount}% off from {product.discountFrom} {product.unit}</p>}
                <div className="mt-2 flex items-center justify-between text-[10px] text-stone-500"><span>Minimum order: {product.minimum} {product.unit}</span><span className="inline-flex items-center gap-1"><Star size={11} className="fill-amber-400 text-amber-500" />{product.rating}</span></div>
                <div className="mt-3 flex gap-2"><input aria-label={`Quantity of ${product.name}`} type="number" min={product.minimum} max={Math.max(0, product.stock - (basket[product.id] || 0))} step="any" value={quantities[product.id] ?? product.minimum} onChange={(event) => setQuantities((current) => ({ ...current, [product.id]: event.target.value }))} className="field w-24" /><button disabled={product.soldOut || product.stock - (basket[product.id] || 0) <= 0} onClick={() => addToBasket(product)} className="flex-1 rounded-lg bg-emerald-700 px-3 text-xs font-bold text-white hover:bg-emerald-800 disabled:cursor-not-allowed disabled:bg-stone-300">Add to basket</button></div>
                <button onClick={() => setBookingProduct(product)} className="mt-2 w-full rounded-lg bg-amber-50 px-3 py-2.5 text-xs font-bold text-amber-800 hover:bg-amber-100">Request advance bulk booking</button>
                <div className="mt-2 grid grid-cols-2 gap-2"><button onClick={() => openCustomerChat(product)} className="rounded-lg border border-stone-200 px-2 py-2 text-[10px] font-bold text-stone-700 hover:bg-stone-50"><MessageCircle size={12} className="mr-1 inline" />Chat / negotiate</button><button onClick={() => openPaymentDetails(product)} className="rounded-lg border border-stone-200 px-2 py-2 text-[10px] font-bold text-stone-700 hover:bg-stone-50">Payment details</button></div>
              </div>
            </article>;
            })}
          </div>
          {!visible.length && <p className="py-12 text-center text-sm text-stone-500">No produce matched your search.</p>}
        </section>

        <aside className="space-y-4 lg:sticky lg:top-24">
          <article className="rounded-xl border border-stone-200 bg-white p-5"><div className="flex items-center justify-between"><h2 className="font-display text-lg font-extrabold text-stone-900">Your basket</h2><span className="rounded-full bg-emerald-50 px-2.5 py-1 text-[10px] font-bold text-emerald-800">{unitCount} units</span></div>
            <div className="mt-4 space-y-3">{basketLines.length ? basketLines.map((item) => <div key={item.id} className="border-b border-stone-100 pb-3 text-xs"><div className="flex justify-between gap-2"><p className="font-bold text-stone-800">{item.name} — {basket[item.id]} {item.unit} {item.discount && basket[item.id] >= item.discountFrom ? <span className="text-emerald-700">({item.discount}% off)</span> : ""}</p><button onClick={() => setBasket((current) => ({ ...current, [item.id]: 0 }))} className="font-bold text-red-600">Remove</button></div><p className="mt-1 text-stone-500">{Math.max(0, item.stock - basket[item.id])} {item.unit} left in stock</p></div>) : <p className="py-3 text-xs text-stone-500">Your basket is empty. Add farm-fresh produce to begin.</p>}</div>
            <div className="mt-4 space-y-2 border-t border-stone-100 pt-3 text-xs"><p className="flex justify-between text-stone-600"><span>Subtotal</span><span>{money(subtotal)}</span></p><p className="flex justify-between text-stone-600"><span>Bulk discount</span><span className="text-emerald-700">−{money(discount)}</span></p><p className="flex justify-between text-sm font-extrabold text-stone-900"><span>Total</span><span>{money(subtotal - discount)}</span></p></div>
            {basketGroups.length > 0 && <div className="mt-4 space-y-2">{basketGroups.map(([farmerId, products]) => <button key={farmerId} onClick={() => startCheckout(products.map((product) => ({ product, quantity: basket[product.id] })))} className="w-full rounded-lg bg-emerald-700 py-3 text-sm font-bold text-white hover:bg-emerald-800">Checkout with {products[0].farm}</button>)}</div>}
            <p className="mt-3 text-[10px] leading-4 text-stone-500">The 10-minute checkout countdown is a demo timer. Orders are recorded as pending; payment and delivery must be coordinated with the farmer.</p>
          </article>
          <article id="recent-orders" className="scroll-mt-24 rounded-xl border border-stone-200 bg-white p-5"><SectionTitle eyebrow="Order history" title="Recent orders" action={<RefreshButton onClick={refreshCustomerData} />} />{orders.length ? <div className="space-y-3">{orders.map((order) => <div key={order._id} className="rounded-lg bg-stone-50 p-3 text-xs"><p className="font-bold text-stone-800">{order._id.slice(-8).toUpperCase()} · {money(order.grandTotal)} · {order.status}</p><p className="mt-1 text-stone-500">{order.items.map((item) => `${item.cropName} (${item.quantity} ${item.unit})`).join(", ")}</p>{order.paymentMethod && <p className="mt-1 text-stone-500">Payment: {order.paymentMethod === "cash_on_delivery" ? "Cash on delivery" : "UPI"}</p>}</div>)}</div> : <p className="text-xs text-stone-500">Your placed orders will appear here.</p>}</article>
          <article className="rounded-xl border border-stone-200 bg-white p-5"><SectionTitle eyebrow="Plan ahead" title="Advance bookings" action={<RefreshButton onClick={refreshCustomerData} />} />{bookings.length ? <div className="space-y-2">{bookings.map((booking) => <div key={booking._id} className="rounded-lg bg-stone-50 p-3 text-xs"><strong>{booking.cropName} · {booking.requestedQty} {booking.unit}</strong><p className="mt-1 text-stone-500">{booking.status} · {new Date(booking.expectedHarvestDate).toLocaleDateString()}</p></div>)}</div> : <p className="text-xs leading-5 text-stone-500">Farmers confirm future-harvest requests directly. A booking is confirmed only after the farmer accepts it.</p>}</article>
          <article className="rounded-xl border border-stone-200 bg-white p-5"><SectionTitle eyebrow="Updates" title="Notifications" action={<RefreshButton onClick={refreshCustomerData} />} />{notifications.length ? <div className="space-y-2">{notifications.map((item) => <p key={item._id} className="rounded-lg bg-emerald-50 p-3 text-xs text-stone-700">{item.message}</p>)}</div> : <p className="text-xs text-stone-500">You’re all caught up.</p>}</article>
        </aside>
      </div>
    </main>

    {bookingProduct && <div className="fixed inset-0 z-50 flex items-center justify-center bg-stone-950/45 p-4" onClick={(event) => { if (event.target === event.currentTarget) setBookingProduct(null); }}><div role="dialog" aria-modal="true" className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl"><div className="flex items-start justify-between"><div><p className="text-xs font-bold uppercase tracking-wider text-amber-700">Future harvest</p><h2 className="mt-1 font-display text-xl font-extrabold">Request advance bulk booking</h2><p className="mt-1 text-sm text-stone-500">{bookingProduct.name} · {bookingProduct.farm}</p></div><button onClick={() => setBookingProduct(null)} aria-label="Close booking dialog"><X size={18} /></button></div><form onSubmit={async (event) => { event.preventDefault(); const data = new FormData(event.currentTarget); try { await api.post("/bookings", { productId: bookingProduct.id, requestedQty: Number(data.get("requestedQty")), expectedHarvestDate: data.get("expectedHarvestDate") }); setBookingProduct(null); await refreshCustomerData(); setNotice(`Booking request sent to ${bookingProduct.farm}.`); } catch (error) { setNotice(error.message); } }} className="mt-5 space-y-3"><label className="block"><span className="label">Requested quantity (kg)</span><input name="requestedQty" type="number" min={bookingProduct.minimum} required className="field" placeholder="e.g. 50" /></label><label className="block"><span className="label">Expected harvest / delivery date</span><input name="expectedHarvestDate" type="date" required className="field" /><span className="mt-1 block text-[10px] text-stone-500">Choose a date from the calendar or type it manually.</span></label><label className="block"><span className="label">Note for the farmer</span><textarea rows="3" className="field resize-y" placeholder="Share your requirements..." /></label><button className="w-full rounded-lg bg-amber-600 py-3 text-sm font-bold text-white hover:bg-amber-700">Send booking request</button></form></div></div>}

    {paymentProduct && <div className="fixed inset-0 z-50 flex items-center justify-center bg-stone-950/45 p-4" onClick={(event) => { if (event.target === event.currentTarget) setPaymentProduct(null); }}><div role="dialog" aria-modal="true" className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl"><div className="flex justify-between"><div><p className="text-xs font-bold uppercase tracking-wider text-emerald-700">Seller payment details</p><h2 className="mt-1 font-display text-xl font-extrabold text-stone-900">{selectedSellerDetails?.farmName || paymentProduct.farm}</h2></div><button aria-label="Close payment details" onClick={() => setPaymentProduct(null)}><X size={18} /></button></div><div className="mt-5 space-y-3 rounded-xl bg-stone-50 p-4 text-sm"><p><span className="text-stone-500">UPI ID</span><br /><strong className="text-emerald-800">{paymentDetails.upiId || "Not provided"}</strong></p><p><span className="text-stone-500">Bank transfer</span><br /><strong>{paymentDetails.accountName || "Not provided"} · {paymentDetails.accountNumber || "Account number not provided"}</strong><br /><span className="text-xs text-stone-500">IFSC: {paymentDetails.ifsc || "Not provided"}</span></p>{paymentDetails.qr ? <img src={paymentDetails.qr} alt="Seller payment QR code" className="mx-auto h-32 w-32 rounded-lg bg-white object-contain" /> : <div className="flex h-20 items-center justify-center rounded-lg border border-dashed border-stone-300 bg-white text-xs text-stone-400"><ImagePlus size={18} className="mr-2" />Seller has not uploaded a QR code</div>}</div><div className="mt-4 flex flex-wrap gap-2 text-[10px] text-stone-500">{paymentDetails.methods.map((method) => <span key={method} className="rounded-full bg-emerald-50 px-2.5 py-1 font-bold uppercase text-emerald-800">{method}</span>)}</div><button onClick={() => { startCheckout([{ product: paymentProduct, quantity: paymentProduct.minimum }]); setPaymentProduct(null); }} className="mt-4 w-full rounded-lg bg-emerald-700 py-2.5 text-sm font-bold text-white">Choose payment method · {money(paymentProduct.price * paymentProduct.minimum)}</button></div></div>}

    {checkout && <div className="fixed inset-0 z-[60] flex items-center justify-center bg-stone-950/50 p-4" onClick={(event) => { if (event.target === event.currentTarget) setCheckout(null); }}><div role="dialog" aria-modal="true" aria-labelledby="checkout-title" className="max-h-[calc(100dvh-2rem)] w-full max-w-lg overflow-y-auto rounded-2xl bg-white p-6 shadow-2xl">
      <div className="flex items-start justify-between gap-4"><div><p className="text-xs font-bold uppercase tracking-wider text-emerald-700">Secure checkout</p><h2 id="checkout-title" className="mt-1 font-display text-2xl font-extrabold text-stone-900">Choose a payment method</h2><p className="mt-1 text-sm text-stone-500">Choose how you’d like to pay</p></div><button aria-label="Close checkout" onClick={() => setCheckout(null)} className="rounded-lg p-1.5 text-stone-500 hover:bg-stone-100"><X size={18} /></button></div>
      <div className={`mt-4 flex items-center justify-between rounded-xl px-4 py-3 ${secondsLeft > 60 ? "bg-amber-50 text-amber-900" : "bg-red-50 text-red-700"}`}><span className="text-xs font-semibold">{secondsLeft > 0 ? "This payment session expires in 10 minutes." : "Payment session expired. Start checkout again."}</span><strong className="font-mono text-lg">{formattedTime}</strong></div>
      <div className="mt-4 flex justify-between border-b border-stone-100 pb-3 text-sm"><span className="text-stone-500">Amount due</span><strong className="font-display text-xl text-emerald-800">{money(checkoutSubtotal - checkoutDiscount)}</strong></div>
      {paymentDetails.methods.length ? <div className="mt-4 space-y-2">{paymentDetails.methods.map((method) => {
        const methodInfo = {
          upi: { label: "UPI apps", icon: Smartphone, note: paymentDetails.upiId || "UPI ID not provided" },
          cash_on_delivery: { label: "Cash on delivery", icon: Coins, note: "Pay the farmer when your order arrives" },
        }[method];
        if (!methodInfo) return null;
        const Icon = methodInfo.icon;
        return <button key={method} onClick={() => setSelectedMethod(method)} className={`flex w-full items-center gap-3 rounded-xl border p-3 text-left transition ${selectedMethod === method ? "border-emerald-600 bg-emerald-50" : "border-stone-200 hover:border-emerald-200"}`}><span className="flex h-10 w-10 items-center justify-center rounded-lg bg-white text-emerald-700"><Icon size={20} /></span><span className="flex-1"><strong className="block text-sm text-stone-800">{methodInfo.label}</strong><small className="text-xs text-stone-500">{methodInfo.note}</small></span><span className={`h-4 w-4 rounded-full border ${selectedMethod === method ? "border-[5px] border-emerald-700" : "border-stone-300"}`} /></button>;
      })}</div> : <p className="mt-4 rounded-lg bg-amber-50 p-3 text-sm text-amber-900">Payment is not configured by this farmer yet.</p>}
      <p className="mt-4 text-xs leading-5 text-stone-500">This demo does not process UPI payments. Coordinate cash-on-delivery or UPI payment directly with the farmer.</p>
      {selectedMethod === "upi" && paymentDetails.methods.includes("upi") && secondsLeft > 0 && <a href={`upi://pay?pa=${encodeURIComponent(paymentDetails.upiId)}&pn=${encodeURIComponent("KisanDirect farmer")}&am=${(checkoutSubtotal - checkoutDiscount).toFixed(2)}&cu=INR&tn=KisanDirect%20order`} className="mt-4 flex w-full items-center justify-center gap-2 rounded-lg border border-emerald-200 py-2.5 text-sm font-bold text-emerald-800 hover:bg-emerald-50"><Smartphone size={16} />Open UPI app</a>}
      <button disabled={!paymentDetails.methods.includes(selectedMethod) || secondsLeft <= 0} onClick={completePayment} className="mt-3 w-full rounded-lg bg-emerald-700 py-3 text-sm font-bold text-white hover:bg-emerald-800 disabled:cursor-not-allowed disabled:bg-stone-300">Place pending order · {money(checkoutSubtotal - checkoutDiscount)}</button>
    </div></div>}

    {chatProduct && <div className="fixed bottom-4 right-4 z-40 flex h-[min(500px,calc(100vh-32px))] w-[min(390px,calc(100vw-32px))] flex-col overflow-hidden rounded-2xl border border-stone-200 bg-white shadow-2xl"><div className="bg-emerald-800 p-4 text-white"><div className="flex justify-between"><div><h2 className="text-sm font-bold">Chat with {chatProduct.farm}</h2><p className="mt-1 text-[10px] text-emerald-100">Discuss the listing and negotiate directly</p></div><button aria-label="Close chat" onClick={() => setChatProduct(null)}><X size={18} /></button></div></div><div className="flex-1 space-y-3 overflow-y-auto bg-stone-50 p-4">{chatMessages.length ? chatMessages.map((message, index) => <p key={index} className={`max-w-[85%] rounded-xl p-3 text-xs leading-5 ${message.from === "buyer" ? "ml-auto bg-emerald-700 text-white" : "bg-white text-stone-700"}`}>{message.text}</p>) : <p className="rounded-xl bg-white p-3 text-xs text-stone-600">Namaste! Ask a question about {chatProduct.name} or suggest a price.</p>}</div><form onSubmit={sendChat} className="flex gap-2 border-t border-stone-100 p-3"><input value={chatInput} onChange={(event) => setChatInput(event.target.value)} placeholder="Ask or suggest a price" className="field text-xs" /><button aria-label="Send message" className="rounded-lg bg-emerald-700 px-3 text-white"><Send size={15} /></button></form></div>}
  </div></Localized>;
}

export default function Workspace({ role, user, language, onLanguageChange, paymentDetails, setPaymentDetails, onLogout, onDeleteAccount }) {
  return role === "farmer"
    ? <SellerWorkspace user={user} language={language} onLanguageChange={onLanguageChange} paymentDetails={paymentDetails} setPaymentDetails={setPaymentDetails} onLogout={onLogout} onDeleteAccount={onDeleteAccount} />
    : <CustomerWorkspace user={user} language={language} onLanguageChange={onLanguageChange} paymentDetails={paymentDetails} setPaymentDetails={setPaymentDetails} onLogout={onLogout} onDeleteAccount={onDeleteAccount} />;
}
