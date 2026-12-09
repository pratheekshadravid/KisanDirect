import { useEffect, useMemo, useState } from "react";
import {
  ArrowRight, Bell, Check, Coins, FileText, ImagePlus, Minus,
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
const localDateAfter = (days) => {
  const date = new Date();
  date.setDate(date.getDate() + days);
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
};
const emptyListing = { name: "", quantity: "", unit: "kg", minimum: "1", price: "", reference: "", discountFrom: "", discount: "", harvest: "", location: "", photo: "" };
const fromApiProduct = (item) => ({
  id: item._id, name: item.cropName, price: item.pricePerUnit, stock: item.availableQty, unit: item.unit,
  initialStock: item.initialQty ?? item.availableQty,
  reference: item.marketRefPrice, discount: item.bulkDiscountPercent, discountFrom: item.bulkDiscountStart,
  minimum: item.minOrderQty ?? 1, location: item.farmLocation, photo: item.imageUrl || "", soldOut: item.isSoldOut,
  farmer: item.farmerName, farmerId: typeof item.farmerId === "object" ? item.farmerId._id : item.farmerId,
  rating: item.ratingAverage || 0, reviewCount: item.reviewCount || 0,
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
  };
};
const isLowStock = (product) => product.stock > 0
  && product.stock <= Math.max(product.minimum * 2, product.initialStock * 0.1);
const nextOrderStatuses = {
  Pending: ["Confirmed", "Packed"],
  Confirmed: ["Packed"],
  Packed: ["On the way"],
  "On the way": ["Delivered"],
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
  const [listingFormOpen, setListingFormOpen] = useState(false);
  const [notice, setNotice] = useState("");
  const [photo, setPhoto] = useState("");
  const [paymentSaved, setPaymentSaved] = useState(false);
  const [removePaymentQr, setRemovePaymentQr] = useState(false);
  const [reply, setReply] = useState("");
  const [rejectionReasons, setRejectionReasons] = useState({});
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
      setListingFormOpen(false);
      window.setTimeout(() => setNotice(""), 3000);
    } catch (error) {
      setNotice(error.message);
    }
  };
  const editProduct = (product) => {
    setEditing(product.id);
    setListingFormOpen(true);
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
  const changeOrderStatus = async (order, status) => {
    try {
      await api.patch(`/orders/${order._id}/status`, { status });
      await refreshSellerData();
      setNotice(`Order updated to ${status}.`);
    } catch (error) {
      setNotice(error.message);
    }
  };
  const rejectOrder = async (order) => {
    const reason = String(rejectionReasons[order._id] || "").trim();
    if (reason.length < 3) {
      setNotice("Enter a rejection reason of at least 3 characters.");
      return;
    }
    try {
      await api.post(`/orders/${order._id}/reject`, { reason });
      setRejectionReasons((current) => ({ ...current, [order._id]: "" }));
      await refreshSellerData();
      setNotice("Order rejected. The customer was notified and stock was returned.");
    } catch (error) {
      setNotice(error.message);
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
      {notice && <p role="status" className="rounded-lg bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-800">{notice}</p>}

      <section className="grid gap-4 md:grid-cols-3">
        {[
          { title: "Active crop listings", value: products.filter((p) => !p.soldOut).length, hint: "Available to customers", icon: Sprout, color: "bg-emerald-50 text-emerald-700" },
          { title: "Pending customer orders", value: sellerOrders.filter((order) => order.status === "Pending").length, hint: "Waiting for your update", icon: FileText, color: "bg-amber-50 text-amber-700" },
          { title: "Low-stock listings", value: products.filter(isLowStock).length, hint: "At or below your stock warning level", icon: TrendingUp, color: "bg-red-50 text-red-700" },
        ].map(({ title, value, hint, icon: Icon, color }) => <article key={title} className="rounded-xl border border-stone-200 bg-white p-5"><div className="flex items-center justify-between"><p className="text-sm font-semibold text-stone-600">{title}</p><span className={`flex h-10 w-10 items-center justify-center rounded-xl ${color}`}><Icon size={20} /></span></div><p className="mt-4 font-display text-3xl font-extrabold text-stone-900">{value}</p><p className="mt-1 text-xs text-stone-500">{hint}</p></article>)}
      </section>

      <section className="grid items-start gap-5 lg:grid-cols-[.8fr_1.7fr]">
        <article className="rounded-xl border border-stone-200 bg-white p-5 sm:p-6">
          <SectionTitle eyebrow="Reference only" title="Illustrative mandi references" detail="Sample benchmark prices" />
          <div className="overflow-hidden rounded-lg border border-stone-200"><table className="w-full text-left text-sm"><thead className="bg-stone-50 text-[10px] font-bold uppercase tracking-wide text-stone-500"><tr><th className="px-3 py-3">Produce</th><th className="px-3 py-3 text-right">Reference rate</th></tr></thead><tbody className="divide-y divide-stone-100">{[["Tomatoes", 24], ["Wheat", 32], ["Potatoes", 18], ["Onions", 28]].map(([crop, rate]) => <tr key={crop}><td className="px-3 py-3 font-semibold text-stone-800">{crop}</td><td className="px-3 py-3 text-right font-bold text-emerald-800">₹{rate} / kg</td></tr>)}</tbody></table></div>
          <p className="mt-3 text-[11px] leading-5 text-stone-500">Prices are illustrative references and may vary by mandi, grade, and date.</p>
        </article>
        <article id="listing-form" className="scroll-mt-24 rounded-xl border border-stone-200 bg-white p-5 sm:p-6">
          {!listingFormOpen
            ? <button onClick={() => { setEditing(null); setListing(emptyListing); setListingFormOpen(true); }} className="flex min-h-40 w-full flex-col items-center justify-center rounded-lg border-2 border-dashed border-emerald-200 text-sm font-bold text-emerald-800 hover:bg-emerald-50"><Plus size={24} className="mb-2" />Add listing</button>
            : <>
          <SectionTitle eyebrow="Share your harvest" title={editing ? "Edit produce listing" : "List new produce"} detail="Set your price and market reference, offer a bulk discount, and upload a real crop photo for buyers." action={<button type="button" onClick={() => { setListingFormOpen(false); setEditing(null); setListing(emptyListing); }} className="rounded-lg border border-stone-200 px-3 py-2 text-xs font-bold text-stone-600">Cancel</button>} />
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
            <div className="flex gap-2 sm:col-span-2"><button type="submit" className="inline-flex flex-1 items-center justify-center gap-2 rounded-lg bg-emerald-700 px-4 py-3 text-sm font-bold text-white transition hover:bg-emerald-800"><Plus size={17} />{editing ? "Save changes" : "Publish listing"}</button></div>
          </form>
          </>}
        </article>
      </section>

      <section>
        <SectionTitle eyebrow="Your inventory" title="My product listings" detail="Keep your stock and pricing up to date." action={<RefreshButton onClick={() => setNotice("Your listings are up to date.")} />} />
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {products.map((product) => <article key={product.id} className="overflow-hidden rounded-xl border border-stone-200 bg-white">
            <div className="relative flex h-36 items-center justify-center overflow-hidden bg-emerald-50">{product.photo ? <img src={product.photo} alt={product.name} className="h-full w-full object-cover" /> : <Sprout className="text-emerald-300" size={44} />}<span className={`absolute right-3 top-3 rounded-full px-2.5 py-1 text-[10px] font-bold ${product.soldOut ? "bg-red-50 text-red-600" : "bg-emerald-50 text-emerald-800"}`}>{product.soldOut ? "Sold out" : "Active"}</span></div>
            <div className="p-4"><div className="flex items-start justify-between"><div><h3 className="font-display text-lg font-extrabold text-stone-900">{product.name}</h3><p className="mt-1 text-xs text-stone-500">{product.location || "Farm location not set"}</p></div><p className="font-display text-lg font-extrabold text-emerald-800">{money(product.price)} <span className="text-xs font-medium text-stone-500">/ {product.unit}</span></p></div>
              <div className="mt-4 space-y-1.5 border-t border-stone-100 pt-3 text-xs text-stone-600"><p className={product.soldOut || isLowStock(product) ? "font-extrabold text-red-600" : "font-semibold text-stone-700"}>{product.soldOut ? "OUT OF STOCK · " : isLowStock(product) ? "LOW STOCK · " : ""}{Number(product.stock).toFixed(3)} {product.unit} available · Minimum order: {product.minimum} {product.unit}</p>{product.reference > 0 && <p>Farmer market reference: {money(product.reference)} / {product.unit}</p>}{product.discount > 0 && <p>{Number(product.discount).toFixed(2)}% off from {Number(product.discountFrom).toFixed(3)} {product.unit}</p>}</div>
              <div className="mt-4 grid grid-cols-3 gap-2"><button onClick={() => editProduct(product)} className="rounded-lg border border-stone-200 px-2 py-2 text-[10px] font-bold text-stone-700 hover:bg-stone-50">Edit listing</button><button onClick={async () => { try { const updated = await api.patch(`/products/${product.id}`, { isSoldOut: !product.soldOut }); setProducts((current) => current.map((item) => item.id === product.id ? fromApiProduct(updated) : item)); } catch (error) { setNotice(error.message); } }} className="rounded-lg bg-emerald-50 px-2 py-2 text-[10px] font-bold text-emerald-800">{product.soldOut ? "Mark available" : "Mark out of stock"}</button><button onClick={async () => { if (!window.confirm(`Delete ${product.name}?`)) return; try { await api.delete(`/products/${product.id}`); setProducts((current) => current.filter((item) => item.id !== product.id)); } catch (error) { setNotice(error.message); } }} className="rounded-lg bg-red-50 px-2 py-2 text-[10px] font-bold text-red-600">Delete listing</button></div>
            </div>
          </article>)}
        </div>
      </section>

      <section className="space-y-5">
        <article className="rounded-xl border border-stone-200 bg-white p-5 sm:p-6">
          <SectionTitle eyebrow="Orders" title="Orders for your produce" detail="Review customer details and move each order through its delivery stages." action={<RefreshButton onClick={refreshSellerData}>Refresh orders</RefreshButton>} />
          {sellerOrders.length ? <div className="space-y-3">{sellerOrders.map((order) => {
            const customer = order.customerId || {};
            const nextStatuses = nextOrderStatuses[order.status] || [];
            return <div key={order._id} className="rounded-lg border border-stone-100 bg-stone-50 p-4 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <strong>{order.customerName} · {money(order.grandTotal)}</strong>
                <span className={`rounded-full px-2.5 py-1 font-bold ${order.status === "Pending" ? "bg-amber-100 text-amber-800" : order.status === "Rejected" || order.status === "Cancelled" ? "bg-red-50 text-red-700" : "bg-emerald-50 text-emerald-800"}`}>{order.status}</span>
              </div>
              <p className="mt-2 text-stone-600">{order.items.map((item) => `${item.cropName} (${item.quantity} ${item.unit})`).join(", ")}</p>
              <div className="mt-2 grid gap-1 text-stone-500 sm:grid-cols-2">
                <p>Phone: {customer.phone || order.customerPhone || "Not available"}</p>
                <p>Village: {customer.location?.district || order.customerVillage || customer.location?.address || "Not provided"}</p>
                <p className="sm:col-span-2">Delivery address: {order.customerAddress || customer.deliveryAddress || customer.location?.address || "Not provided"}{order.customerPincode ? ` · ${order.customerPincode}` : ""}</p>
              </div>
              {order.paymentMethod && <p className="mt-2 text-stone-500">Payment: {order.paymentMethod === "cash_on_delivery" ? "Cash on delivery" : "UPI"} · Payment is not verified by KisanDirect</p>}
              {(nextStatuses.length > 0 || ["Pending", "Confirmed"].includes(order.status)) && <div className="mt-3 flex flex-wrap items-end gap-2">
                {nextStatuses.length > 0 && <label className="flex items-center gap-2 font-semibold text-stone-700"><span>Update status:</span><select key={`${order._id}-${order.status}`} defaultValue="" onChange={(event) => { if (event.target.value) changeOrderStatus(order, event.target.value); }} className="rounded-lg border border-stone-200 bg-white px-3 py-2 text-xs"><option value="" disabled>Choose next step</option>{nextStatuses.map((status) => <option key={status}>{status}</option>)}</select></label>}
                {["Pending", "Confirmed"].includes(order.status) && <><label className="min-w-[220px] flex-1"><span className="mb-1 block font-semibold text-stone-700">Reason for rejection</span><textarea rows="1" maxLength={500} value={rejectionReasons[order._id] || ""} onChange={(event) => setRejectionReasons((current) => ({ ...current, [order._id]: event.target.value }))} className="field resize-y" placeholder="Why can’t you fulfill this order?" /></label><button onClick={() => rejectOrder(order)} disabled={String(rejectionReasons[order._id] || "").trim().length < 3} className="rounded-lg bg-red-50 px-3 py-2.5 font-bold text-red-700 hover:bg-red-100 disabled:cursor-not-allowed disabled:opacity-50">Reject order</button></>}
              </div>}
            </div>;
          })}</div> : <p className="rounded-lg bg-stone-50 p-5 text-center text-sm text-stone-500">No customer orders yet. Your published produce can be discovered in the marketplace.</p>}
        </article>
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
  const [quantityDrafts, setQuantityDrafts] = useState({});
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
  const [deliveryAddressChoice, setDeliveryAddressChoice] = useState(() => (
    (user.deliveryAddress || user.location?.address) && /^[0-9]{6}$/.test(String(user.pincode || ""))
      ? "saved"
      : "new"
  ));
  const [newDeliveryAddress, setNewDeliveryAddress] = useState("");
  const [newDeliveryPincode, setNewDeliveryPincode] = useState("");
  const [notice, setNotice] = useState("");
  const [checkout, setCheckout] = useState(null);
  const [checkoutLoading, setCheckoutLoading] = useState(false);
  const [policyGroups, setPolicyGroups] = useState(null);
  const [policyAcknowledged, setPolicyAcknowledged] = useState(false);
  const [policyDeliveryDate, setPolicyDeliveryDate] = useState("");
  const [reviewDrafts, setReviewDrafts] = useState({});
  const [selectedMethod, setSelectedMethod] = useState(paymentDetails.methods[0] || "");
  const [clock, setClock] = useState(Date.now());
  const savedDeliveryAddress = String(user.deliveryAddress || user.location?.address || "").trim();
  const savedDeliveryPincode = String(user.pincode || "").trim();
  const hasSavedDeliveryAddress = Boolean(savedDeliveryAddress && /^[0-9]{6}$/.test(savedDeliveryPincode));
  const deliveryAddress = deliveryAddressChoice === "saved" ? savedDeliveryAddress : newDeliveryAddress.trim();
  const deliveryPincode = deliveryAddressChoice === "saved" ? savedDeliveryPincode : newDeliveryPincode.trim();
  const isDeliveryAddressValid = Boolean(deliveryAddress && deliveryAddress.length <= 300 && /^[0-9]{6}$/.test(deliveryPincode));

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
  const activeCheckoutGroup = checkout?.groups[checkout.groupIndex];
  const checkoutLines = activeCheckoutGroup?.items.map(({ id, quantity }) => {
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

  const addToBasket = (product, requested = product.minimum) => {
    const available = product.stock - (basket[product.id] || 0);
    if (available < requested) {
      setNotice(`Only ${Math.max(available, 0)} ${product.unit} of ${product.name} is available.`);
      window.setTimeout(() => setNotice(""), 3000);
      return;
    }
    setBasket((current) => ({ ...current, [product.id]: (current[product.id] || 0) + requested }));
  };
  const changeBasketQuantity = (product, amount) => {
    const currentQuantity = basket[product.id] || 0;
    const steppedQuantity = currentQuantity + amount;
    const nextQuantity = amount < 0 && currentQuantity > product.minimum && steppedQuantity < product.minimum
      ? product.minimum
      : steppedQuantity;
    if (nextQuantity > product.stock) {
      setNotice(`Only ${Math.max(0, product.stock - currentQuantity)} ${product.unit} of ${product.name} is available.`);
      return;
    }
    setBasket((current) => {
      const next = { ...current };
      if (nextQuantity < product.minimum) delete next[product.id];
      else next[product.id] = nextQuantity;
      return next;
    });
  };
  const commitBasketQuantity = (product, rawQuantity) => {
    const quantity = Number(rawQuantity);
    if (!rawQuantity.trim() || !Number.isFinite(quantity) || quantity < product.minimum) {
      setNotice(`The minimum order for ${product.name} is ${product.minimum} ${product.unit}.`);
    } else if (quantity > product.stock) {
      setNotice(`Only ${product.stock} ${product.unit} of ${product.name} is available.`);
    } else {
      setBasket((current) => ({ ...current, [product.id]: quantity }));
      setNotice("");
    }
    setQuantityDrafts((current) => {
      const next = { ...current };
      delete next[product.id];
      return next;
    });
  };
  const openPolicyCheckout = (farmerGroups) => {
    const groups = farmerGroups.map(([farmerId, products]) => ({
      farmerId,
      farm: products[0].farm,
      isBulk: products.some((product) => product.discountFrom > 0 && basket[product.id] >= product.discountFrom),
      items: products.map((product) => ({ id: product.id, quantity: basket[product.id] || product.minimum })),
    }));
    setNotice("");
    setPolicyGroups(groups);
    setPolicyAcknowledged(false);
    setPolicyDeliveryDate(groups.some((group) => group.isBulk) ? localDateAfter(3) : "");
    setDeliveryAddressChoice(hasSavedDeliveryAddress ? "saved" : "new");
    setNewDeliveryAddress("");
    setNewDeliveryPincode("");
  };
  const startCheckout = async () => {
    if (!policyGroups?.length || !policyAcknowledged) return;
    if (!isDeliveryAddressValid) {
      setNotice("Enter a delivery address and a valid 6-digit pincode.");
      return;
    }
    const requiresDeliveryDate = policyGroups.some((group) => group.isBulk);
    if (requiresDeliveryDate && policyDeliveryDate < localDateAfter(3)) {
      setNotice("Bulk order delivery dates must be at least 3 days from today.");
      return;
    }
    setNotice("");
    setCheckoutLoading(true);
    try {
      const { paymentDetails: sellerPayment } = await api.get(`/seller/payment-details/${policyGroups[0].farmerId}`);
      const availablePayment = paymentFromApi(sellerPayment);
      setPaymentDetails(availablePayment);
      setSelectedMethod(availablePayment.methods[0] || "");
      setClock(Date.now());
      setCheckout({
        groups: policyGroups,
        groupIndex: 0,
        deliveryDate: requiresDeliveryDate ? policyDeliveryDate : "",
        deliveryAddress,
        deliveryPincode,
        expiresAt: Date.now() + 10 * 60 * 1000,
      });
      setPolicyGroups(null);
    } catch (error) {
      setNotice(error.message);
    } finally {
      setCheckoutLoading(false);
    }
  };
  const completePayment = async () => {
    if (!checkout || !activeCheckoutGroup || Date.now() >= checkout.expiresAt || !paymentDetails.methods.includes(selectedMethod) || checkoutLoading) {
      setClock(Date.now());
      return;
    }
    setNotice("");
    setCheckoutLoading(true);
    try {
      const { orders: placedOrders } = await api.post("/orders", {
        items: activeCheckoutGroup.items.map(({ id, quantity }) => ({ productId: id, quantity })),
        paymentMethod: selectedMethod,
        policyAccepted: true,
        expectedDeliveryDate: activeCheckoutGroup.isBulk ? checkout.deliveryDate : undefined,
        deliveryAddress: checkout.deliveryAddress,
        deliveryPincode: checkout.deliveryPincode,
      });
      setOrders((current) => [...placedOrders, ...current]);
      setBasket((current) => {
        const remainingBasket = { ...current };
        activeCheckoutGroup.items.forEach(({ id, quantity }) => {
          remainingBasket[id] = Math.max(0, (remainingBasket[id] || 0) - quantity);
        });
        return remainingBasket;
      });
      await refreshCustomerData();
      const nextIndex = checkout.groupIndex + 1;
      if (nextIndex < checkout.groups.length) {
        try {
          const nextGroup = checkout.groups[nextIndex];
          const { paymentDetails: sellerPayment } = await api.get(`/seller/payment-details/${nextGroup.farmerId}`);
          const availablePayment = paymentFromApi(sellerPayment);
          setPaymentDetails(availablePayment);
          setSelectedMethod(availablePayment.methods[0] || "");
          setCheckout((current) => current && ({
            ...current,
            groupIndex: nextIndex,
            expiresAt: Date.now() + 10 * 60 * 1000,
          }));
          setNotice(`Order with ${activeCheckoutGroup.farm} recorded. Continue with ${nextGroup.farm}.`);
        } catch (error) {
          setCheckout(null);
          setNotice(`Order with ${activeCheckoutGroup.farm} was recorded. Could not load the next farmer's payment details: ${error.message} Remaining items are still in your basket.`);
        }
      } else {
        setCheckout(null);
        setNotice("All farmer orders were recorded as pending. This demo does not verify payment.");
      }
      window.setTimeout(() => setNotice(""), 5000);
    } catch (error) {
      setNotice(error.message);
    } finally {
      setCheckoutLoading(false);
    }
  };
  const cancelOrder = async (order) => {
    try {
      await api.post(`/orders/${order._id}/cancel`);
      await refreshCustomerData();
      setNotice("Order cancelled. Its stock has been returned to the farmer's available inventory.");
    } catch (error) {
      setNotice(error.message);
    }
  };
  const submitReview = async (order, productId, key) => {
    const draft = reviewDrafts[key] || { rating: "5", comment: "" };
    try {
      await api.post(`/orders/${order._id}/reviews`, {
        productId,
        rating: Number(draft.rating),
        comment: draft.comment,
      });
      await refreshCustomerData();
      setNotice("Thanks for rating this product.");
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
              <div className="relative h-40 bg-emerald-50"><img src={imageUrl(product.image)} alt={product.name} className="h-full w-full object-cover" loading="lazy" /><span className="absolute left-3 top-3 rounded-full bg-white/95 px-2.5 py-1 text-[9px] font-extrabold tracking-wide text-emerald-800">{product.farm}</span>{!outOfStock && <button disabled={remainingStock < product.minimum} onClick={() => addToBasket(product)} className="absolute bottom-3 right-3 inline-flex items-center gap-1 rounded-lg bg-emerald-700 px-3 py-2 text-[10px] font-bold text-white shadow hover:bg-emerald-800 disabled:cursor-not-allowed disabled:bg-stone-400"><Plus size={13} />Add</button>}{outOfStock && <span className="absolute inset-x-0 bottom-0 bg-red-50/95 px-3 py-2 text-center text-[10px] font-extrabold text-red-600">OUT OF STOCK · Restock or advance booking may be available</span>}</div>
              <div className="p-4"><h3 className="font-display text-lg font-extrabold text-stone-900">{product.name}</h3><p className="mt-1 flex items-center gap-1 text-xs text-stone-500"><MapPin size={13} />{product.location} · {outOfStock ? "Out of stock" : `${remainingStock} ${product.unit} available`}</p>
                <div className="mt-3 flex items-end justify-between gap-2"><p className="font-display text-xl font-extrabold text-emerald-800">{money(product.price)}<span className="ml-1 text-xs font-medium text-stone-500">/ {product.unit}</span></p><p className="text-right text-[10px] text-stone-500">Farmer market ref.<br /><b>{money(product.reference)} / {product.unit}</b></p></div>
                {product.discount > 0 && <p className="mt-2 inline-flex rounded-full bg-amber-100 px-2.5 py-1 text-[10px] font-bold text-amber-800">{product.discount}% off from {product.discountFrom} {product.unit}</p>}
                <div className="mt-2 flex items-center justify-between text-[10px] text-stone-500"><span>Minimum order: {product.minimum} {product.unit}</span><span className="inline-flex items-center gap-1"><Star size={11} className="fill-amber-400 text-amber-500" />{product.reviewCount ? `${Number(product.rating).toFixed(1)} / 5 · ${product.reviewCount} reviews` : "No reviews yet"}</span></div>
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
            <div className="mt-4 space-y-3">{basketLines.length ? basketLines.map((item) => <div key={item.id} className="border-b border-stone-100 pb-3 text-xs"><div className="flex items-start justify-between gap-2"><p className="font-bold text-stone-800">{item.name} {item.discount && basket[item.id] >= item.discountFrom ? <span className="text-emerald-700">({item.discount}% off)</span> : ""}</p><button onClick={() => setBasket((current) => { const next = { ...current }; delete next[item.id]; return next; })} className="font-bold text-red-600">Remove</button></div><div className="mt-2 flex items-center justify-between gap-2"><div className="inline-flex items-center gap-2 rounded-lg border border-stone-200 px-2 py-1"><button aria-label={`Decrease ${item.name}`} onClick={() => changeBasketQuantity(item, -1)} className="rounded p-1 text-stone-600 hover:bg-stone-100"><Minus size={13} /></button><label className="flex items-center gap-1"><input type="number" min={item.minimum} max={item.stock} step="any" value={quantityDrafts[item.id] ?? basket[item.id]} onChange={(event) => setQuantityDrafts((current) => ({ ...current, [item.id]: event.target.value }))} onBlur={(event) => { if (quantityDrafts[item.id] !== undefined) commitBasketQuantity(item, event.currentTarget.value); }} className="w-16 border-0 bg-transparent p-0 text-center font-bold text-stone-800 focus:outline-none focus:ring-0" aria-label={`Quantity for ${item.name}`} /></label><span>{item.unit}</span><button aria-label={`Increase ${item.name}`} disabled={basket[item.id] + 1 > item.stock} onClick={() => changeBasketQuantity(item, 1)} className="rounded p-1 text-stone-600 hover:bg-stone-100 disabled:text-stone-300"><Plus size={13} /></button></div><span className="text-right text-stone-500">{Math.max(0, item.stock - basket[item.id])} {item.unit} available</span></div></div>) : <p className="py-3 text-xs text-stone-500">Your basket is empty. Add farm-fresh produce to begin.</p>}</div>
            <div className="mt-4 space-y-2 border-t border-stone-100 pt-3 text-xs"><p className="flex justify-between text-stone-600"><span>Subtotal</span><span>{money(subtotal)}</span></p><p className="flex justify-between text-stone-600"><span>Bulk discount</span><span className="text-emerald-700">−{money(discount)}</span></p><p className="flex justify-between text-sm font-extrabold text-stone-900"><span>Total</span><span>{money(subtotal - discount)}</span></p></div>
            {basketGroups.length > 0 && <button onClick={() => openPolicyCheckout(basketGroups)} className="mt-4 w-full rounded-lg bg-emerald-700 py-3 text-sm font-bold text-white hover:bg-emerald-800">Pay now · {basketGroups.length} {basketGroups.length === 1 ? "farmer" : "farmers"}</button>}
            <p className="mt-3 text-[10px] leading-4 text-stone-500">Each farmer’s order and seller-provided payment method are handled separately. UPI is not verified by KisanDirect.</p>
          </article>
          <article id="recent-orders" className="scroll-mt-24 rounded-xl border border-stone-200 bg-white p-5">
            <SectionTitle eyebrow="Order history" title="Recent orders" action={<RefreshButton onClick={refreshCustomerData} />} />
            {orders.length ? <div className="space-y-3">{orders.map((order) => {
              const statusHistory = order.statusHistory || [];
              const productStatuses = ["Pending", "Confirmed", "Packed", "On the way", "Delivered"];
              return <div key={order._id} className="rounded-lg bg-stone-50 p-3 text-xs">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div><p className="font-bold text-stone-800">{order._id.slice(-8).toUpperCase()} · {money(order.grandTotal)}</p><p className="mt-1 text-stone-500">Farmer: {order.farmerId?.farmName || order.farmerId?.fullName || "Local farmer"} · {new Date(order.createdAt).toLocaleString()}</p></div>
                  <span className={`rounded-full px-2.5 py-1 font-bold ${order.status === "Pending" ? "bg-amber-100 text-amber-800" : order.status === "Cancelled" || order.status === "Rejected" ? "bg-red-50 text-red-700" : "bg-emerald-50 text-emerald-800"}`}>{order.status}</span>
                </div>
                <p className="mt-2 text-stone-600">{order.items.map((item) => `${item.cropName} (${item.quantity} ${item.unit})`).join(", ")}</p>
                {order.customerAddress && <p className="mt-1 text-stone-500">Deliver to: {order.customerAddress}{order.customerPincode ? ` · ${order.customerPincode}` : ""}</p>}
                {order.expectedDeliveryDate && <p className="mt-1 text-stone-500">Expected delivery date: {new Date(`${order.expectedDeliveryDate}T12:00:00`).toLocaleDateString()}</p>}
                {order.paymentMethod && <p className="mt-1 text-stone-500">Payment: {order.paymentMethod === "cash_on_delivery" ? "Cash on delivery" : "UPI"} · Seller payment is not verified by KisanDirect</p>}
                <div className="mt-3 border-t border-stone-200 pt-2">
                  <p className="font-bold text-stone-700">Order tracking</p>
                  {order.status === "Cancelled"
                    ? <p className="mt-1 text-red-700">Order cancelled · Inventory returned to available stock</p>
                    : order.status === "Rejected"
                      ? <p className="mt-1 text-red-700">Farmer rejected this order · Inventory returned to available stock{order.rejectionReason ? ` · Reason: ${order.rejectionReason}` : ""}</p>
                    : <div className="mt-2 flex flex-wrap gap-2">{productStatuses.map((status) => {
                      const reached = statusHistory.some((entry) => entry.status === status);
                      return <span key={status} className={`rounded-full px-2 py-1 ${reached ? "bg-emerald-100 font-bold text-emerald-800" : "bg-white text-stone-400"}`}>{reached ? "✓ " : ""}{status}</span>;
                    })}</div>}
                  {statusHistory.length > 0 && <p className="mt-2 text-[10px] text-stone-500">Last update: {statusHistory.at(-1).status} · {new Date(statusHistory.at(-1).changedAt || order.createdAt).toLocaleString()}</p>}
                </div>
                {order.canCancel && <button onClick={() => cancelOrder(order)} className="mt-3 rounded-lg bg-red-50 px-3 py-2 font-bold text-red-700 hover:bg-red-100">Cancel order</button>}
                {order.status === "Delivered" && <div className="mt-3 space-y-3 border-t border-stone-200 pt-3">
                  {order.items.map((item) => {
                    const productId = String(item.productId);
                    const existingReview = order.reviews?.find((review) => String(review.productId) === productId);
                    const draftKey = `${order._id}:${productId}`;
                    const draft = reviewDrafts[draftKey] || { rating: "5", comment: "" };
                    return <div key={productId} className="rounded-lg bg-white p-3">
                      <p className="font-bold text-stone-700">Rate {item.cropName}</p>
                      {existingReview
                        ? <p className="mt-1 text-amber-700">Your rating: {"★".repeat(existingReview.rating)}{"☆".repeat(5 - existingReview.rating)}</p>
                        : <div className="mt-2 grid gap-2 sm:grid-cols-[100px_1fr_auto]">
                          <select aria-label={`Rating for ${item.cropName}`} value={draft.rating} onChange={(event) => setReviewDrafts((current) => ({ ...current, [draftKey]: { ...draft, rating: event.target.value } }))} className="field"><option value="5">5 stars</option><option value="4">4 stars</option><option value="3">3 stars</option><option value="2">2 stars</option><option value="1">1 star</option></select>
                          <input aria-label={`Review for ${item.cropName}`} maxLength={500} value={draft.comment} onChange={(event) => setReviewDrafts((current) => ({ ...current, [draftKey]: { ...draft, comment: event.target.value } }))} className="field" placeholder="Optional comment" />
                          <button onClick={() => submitReview(order, productId, draftKey)} className="rounded-lg bg-emerald-700 px-3 py-2 font-bold text-white">Submit</button>
                        </div>}
                    </div>;
                  })}
                </div>}
              </div>;
            })}</div> : <p className="text-xs text-stone-500">Your placed orders will appear here.</p>}
          </article>
          <article className="rounded-xl border border-stone-200 bg-white p-5"><SectionTitle eyebrow="Plan ahead" title="Advance bookings" action={<RefreshButton onClick={refreshCustomerData} />} />{bookings.length ? <div className="space-y-2">{bookings.map((booking) => <div key={booking._id} className="rounded-lg bg-stone-50 p-3 text-xs"><strong>{booking.cropName} · {booking.requestedQty} {booking.unit}</strong><p className="mt-1 text-stone-500">{booking.status} · {new Date(booking.expectedHarvestDate).toLocaleDateString()}</p></div>)}</div> : <p className="text-xs leading-5 text-stone-500">Farmers confirm future-harvest requests directly. A booking is confirmed only after the farmer accepts it.</p>}</article>
          <article className="rounded-xl border border-stone-200 bg-white p-5"><SectionTitle eyebrow="Updates" title="Notifications" action={<RefreshButton onClick={refreshCustomerData} />} />{notifications.length ? <div className="space-y-2">{notifications.map((item) => <p key={item._id} className="rounded-lg bg-emerald-50 p-3 text-xs text-stone-700">{item.message}</p>)}</div> : <p className="text-xs text-stone-500">You’re all caught up.</p>}</article>
        </aside>
      </div>
    </main>

    {bookingProduct && <div className="fixed inset-0 z-50 flex items-center justify-center bg-stone-950/45 p-4" onClick={(event) => { if (event.target === event.currentTarget) setBookingProduct(null); }}><div role="dialog" aria-modal="true" className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl"><div className="flex items-start justify-between"><div><p className="text-xs font-bold uppercase tracking-wider text-amber-700">Future harvest</p><h2 className="mt-1 font-display text-xl font-extrabold">Request advance bulk booking</h2><p className="mt-1 text-sm text-stone-500">{bookingProduct.name} · {bookingProduct.farm}</p></div><button onClick={() => setBookingProduct(null)} aria-label="Close booking dialog"><X size={18} /></button></div><form onSubmit={async (event) => { event.preventDefault(); const data = new FormData(event.currentTarget); try { await api.post("/bookings", { productId: bookingProduct.id, requestedQty: Number(data.get("requestedQty")), expectedHarvestDate: data.get("expectedHarvestDate") }); setBookingProduct(null); await refreshCustomerData(); setNotice(`Booking request sent to ${bookingProduct.farm}.`); } catch (error) { setNotice(error.message); } }} className="mt-5 space-y-3"><label className="block"><span className="label">Requested quantity ({bookingProduct.unit})</span><input name="requestedQty" type="number" min={bookingProduct.minimum} required className="field" placeholder="e.g. 50" /></label><label className="block"><span className="label">Expected harvest / delivery date</span><input name="expectedHarvestDate" type="date" min={localDateAfter(14)} required className="field" /><span className="mt-1 block text-[10px] text-stone-500">Choose a date at least 14 days from today using the calendar or manual entry.</span></label><label className="block"><span className="label">Note for the farmer</span><textarea rows="3" className="field resize-y" placeholder="Share your requirements..." /></label><button className="w-full rounded-lg bg-amber-600 py-3 text-sm font-bold text-white hover:bg-amber-700">Send booking request</button></form></div></div>}

    {paymentProduct && <div className="fixed inset-0 z-50 flex items-center justify-center bg-stone-950/45 p-4" onClick={(event) => { if (event.target === event.currentTarget) setPaymentProduct(null); }}><div role="dialog" aria-modal="true" className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl"><div className="flex justify-between"><div><p className="text-xs font-bold uppercase tracking-wider text-emerald-700">Seller payment details</p><h2 className="mt-1 font-display text-xl font-extrabold text-stone-900">{selectedSellerDetails?.farmName || paymentProduct.farm}</h2></div><button aria-label="Close payment details" onClick={() => setPaymentProduct(null)}><X size={18} /></button></div>{notice && <p role="status" className="mt-3 rounded-lg bg-red-50 px-3 py-2 text-xs text-red-700">{notice}</p>}<div className="mt-5 space-y-3 rounded-xl bg-stone-50 p-4 text-sm"><p><span className="text-stone-500">UPI ID</span><br /><strong className="text-emerald-800">{paymentDetails.upiId || "Not provided"}</strong></p><p><span className="text-stone-500">Bank transfer</span><br /><strong>{paymentDetails.accountName || "Not provided"} · {paymentDetails.accountNumber || "Account number not provided"}</strong><br /><span className="text-xs text-stone-500">IFSC: {paymentDetails.ifsc || "Not provided"}</span></p>{paymentDetails.qr ? <img src={paymentDetails.qr} alt="Seller payment QR code" className="mx-auto h-32 w-32 rounded-lg bg-white object-contain" /> : <div className="flex h-20 items-center justify-center rounded-lg border border-dashed border-stone-300 bg-white text-xs text-stone-400"><ImagePlus size={18} className="mr-2" />Seller has not uploaded a QR code</div>}</div><div className="mt-4 flex flex-wrap gap-2 text-[10px] text-stone-500">{paymentDetails.methods.map((method) => <span key={method} className="rounded-full bg-emerald-50 px-2.5 py-1 font-bold uppercase text-emerald-800">{method}</span>)}</div><p className="mt-4 text-xs leading-5 text-stone-500">Seller payment details are shown again in that farmer’s checkout step.</p></div></div>}

    {policyGroups && <div className="fixed inset-0 z-[55] flex items-center justify-center bg-stone-950/50 p-4" onClick={(event) => { if (event.target === event.currentTarget) setPolicyGroups(null); }}>
      <div role="dialog" aria-modal="true" aria-labelledby="order-policy-title" className="max-h-[calc(100dvh-2rem)] w-full max-w-lg overflow-y-auto rounded-2xl bg-white p-6 shadow-2xl">
        <div className="flex items-start justify-between gap-4"><div><p className="text-xs font-bold uppercase tracking-wider text-amber-700">Before payment</p><h2 id="order-policy-title" className="mt-1 font-display text-2xl font-extrabold text-stone-900">Please review the order policy</h2></div><button aria-label="Close policy" onClick={() => setPolicyGroups(null)} className="rounded-lg p-1.5 text-stone-500 hover:bg-stone-100"><X size={18} /></button></div>
        {notice && <p role="status" className="mt-3 rounded-lg bg-red-50 px-3 py-2 text-xs text-red-700">{notice}</p>}
        <fieldset className="mt-4 space-y-3 rounded-xl border border-stone-200 p-3">
          <legend className="px-1 text-sm font-bold text-stone-800">Where should we deliver this order?</legend>
          {hasSavedDeliveryAddress && <label className="flex cursor-pointer items-start gap-2 text-xs text-stone-700"><input type="radio" name="delivery-address-choice" checked={deliveryAddressChoice === "saved"} onChange={() => setDeliveryAddressChoice("saved")} className="mt-0.5 accent-emerald-700" /><span><strong>Deliver to this address</strong><br />{savedDeliveryAddress} · {savedDeliveryPincode}</span></label>}
          <label className="flex cursor-pointer items-start gap-2 text-xs text-stone-700"><input type="radio" name="delivery-address-choice" checked={deliveryAddressChoice === "new"} onChange={() => setDeliveryAddressChoice("new")} className="mt-0.5 accent-emerald-700" /><span><strong>Add a new address</strong></span></label>
          {deliveryAddressChoice === "new" && <div className="grid gap-2 pl-6 sm:grid-cols-[minmax(0,1fr)_120px]">
            <label><span className="label">Delivery address</span><textarea value={newDeliveryAddress} onChange={(event) => setNewDeliveryAddress(event.target.value)} maxLength={300} rows={2} className="field resize-y" placeholder="House, street, village / city, district" /></label>
            <label><span className="label">Pincode</span><input value={newDeliveryPincode} onChange={(event) => setNewDeliveryPincode(event.target.value.replace(/\D/g, "").slice(0, 6))} inputMode="numeric" pattern="[0-9]{6}" className="field" placeholder="6 digits" /></label>
          </div>}
          {!isDeliveryAddressValid && <p className="pl-6 text-[10px] text-red-700">Enter a delivery address (up to 300 characters) and a valid 6-digit pincode.</p>}
        </fieldset>
        <ul className="mt-4 list-disc space-y-2 pl-5 text-sm leading-6 text-stone-700"><li>Orders cannot be returned or refunded.</li><li>If an item is damaged, replacement may be requested only with a video showing the package being opened.</li><li>Standard orders can be cancelled within 3 hours of placing them.</li><li>Bulk orders can be cancelled no later than 3 days before their scheduled delivery date. A bulk order meets the farmer’s listed bulk-discount quantity threshold.</li></ul>
        {policyGroups.some((group) => group.isBulk) && <label className="mt-4 block"><span className="label">Bulk order delivery date</span><input type="date" min={localDateAfter(3)} value={policyDeliveryDate} onChange={(event) => setPolicyDeliveryDate(event.target.value)} required className="field" /><span className="mt-1 block text-[10px] text-stone-500">Choose at least 3 days from today using the calendar or type the date manually.</span></label>}
        <label className="mt-4 flex items-start gap-2 text-xs leading-5 text-stone-700"><input type="checkbox" checked={policyAcknowledged} onChange={(event) => setPolicyAcknowledged(event.target.checked)} className="mt-1 accent-emerald-700" /><span>I have read and agree to the cancellation, no-return, and damage-replacement policy.</span></label>
        <button disabled={!policyAcknowledged || checkoutLoading || !isDeliveryAddressValid} onClick={startCheckout} className="mt-5 w-full rounded-lg bg-emerald-700 py-3 text-sm font-bold text-white hover:bg-emerald-800 disabled:cursor-not-allowed disabled:bg-stone-300">{checkoutLoading ? "Loading seller details…" : `Agree and continue · ${policyGroups.length} farmer${policyGroups.length === 1 ? "" : "s"}`}</button>
      </div>
    </div>}

    {checkout && activeCheckoutGroup && <div className="fixed inset-0 z-[60] flex items-center justify-center bg-stone-950/50 p-4" onClick={(event) => { if (event.target === event.currentTarget) setCheckout(null); }}><div role="dialog" aria-modal="true" aria-labelledby="checkout-title" className="max-h-[calc(100dvh-2rem)] w-full max-w-lg overflow-y-auto rounded-2xl bg-white p-6 shadow-2xl">
      <div className="flex items-start justify-between gap-4"><div><p className="text-xs font-bold uppercase tracking-wider text-emerald-700">Farmer {checkout.groupIndex + 1} of {checkout.groups.length}</p><h2 id="checkout-title" className="mt-1 font-display text-2xl font-extrabold text-stone-900">Pay {activeCheckoutGroup.farm}</h2><p className="mt-1 text-sm text-stone-500">Place this farmer’s order before moving to the next seller.</p></div><button aria-label="Close checkout" onClick={() => setCheckout(null)} className="rounded-lg p-1.5 text-stone-500 hover:bg-stone-100"><X size={18} /></button></div>
      {notice && <p role="status" className="mt-3 rounded-lg bg-red-50 px-3 py-2 text-xs text-red-700">{notice}</p>}
      <div className={`mt-4 flex items-center justify-between rounded-xl px-4 py-3 ${secondsLeft > 60 ? "bg-amber-50 text-amber-900" : "bg-red-50 text-red-700"}`}><span className="text-xs font-semibold">{secondsLeft > 0 ? "This payment session expires in 10 minutes." : "Payment session expired. Start checkout again."}</span><strong className="font-mono text-lg">{formattedTime}</strong></div>
      <div className="mt-4 space-y-1 rounded-lg bg-stone-50 p-3 text-xs text-stone-600">{checkoutLines.map(({ product, quantity }) => <p key={product.id}>{product.name} · {quantity} {product.unit}</p>)}{activeCheckoutGroup.isBulk && checkout.deliveryDate && <p className="font-semibold">Expected delivery: {new Date(`${checkout.deliveryDate}T12:00:00`).toLocaleDateString()}</p>}</div>
      <p className="mt-3 rounded-lg bg-emerald-50 p-3 text-xs text-stone-700"><strong>Deliver to:</strong> {checkout.deliveryAddress} · {checkout.deliveryPincode}</p>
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
      {(paymentDetails.upiId || paymentDetails.accountNumber || paymentDetails.qr) && <div className="mt-4 flex items-center gap-3 rounded-lg border border-stone-100 p-3 text-xs"><div className="min-w-0 flex-1"><p><span className="text-stone-500">UPI ID:</span> <strong className="text-emerald-800">{paymentDetails.upiId || "Not provided"}</strong></p><p className="mt-1"><span className="text-stone-500">Bank:</span> <strong>{paymentDetails.accountName || "Not provided"} · {paymentDetails.accountNumber || "Not provided"}</strong></p><p className="mt-1 text-stone-500">IFSC: {paymentDetails.ifsc || "Not provided"}</p></div>{paymentDetails.qr && <img src={paymentDetails.qr} alt={`${activeCheckoutGroup.farm} payment QR`} className="h-20 w-20 rounded-lg object-contain" />}</div>}
      <p className="mt-4 text-xs leading-5 text-stone-500">This demo does not process or verify UPI payments. Coordinate payment directly with the farmer; the order will remain pending.</p>
      {selectedMethod === "upi" && paymentDetails.methods.includes("upi") && secondsLeft > 0 && <a href={`upi://pay?pa=${encodeURIComponent(paymentDetails.upiId)}&pn=${encodeURIComponent(activeCheckoutGroup.farm)}&am=${(checkoutSubtotal - checkoutDiscount).toFixed(2)}&cu=INR&tn=${encodeURIComponent("KisanDirect order")}`} className="mt-4 flex w-full items-center justify-center gap-2 rounded-lg border border-emerald-200 py-2.5 text-sm font-bold text-emerald-800 hover:bg-emerald-50"><Smartphone size={16} />Open UPI app</a>}
      <button disabled={checkoutLoading || !paymentDetails.methods.includes(selectedMethod) || secondsLeft <= 0} onClick={completePayment} className="mt-3 w-full rounded-lg bg-emerald-700 py-3 text-sm font-bold text-white hover:bg-emerald-800 disabled:cursor-not-allowed disabled:bg-stone-300">{checkoutLoading ? "Placing order…" : `Place ${activeCheckoutGroup.farm} order · ${money(checkoutSubtotal - checkoutDiscount)}`}</button>
    </div></div>}

    {chatProduct && <div className="fixed bottom-4 right-4 z-40 flex h-[min(500px,calc(100vh-32px))] w-[min(390px,calc(100vw-32px))] flex-col overflow-hidden rounded-2xl border border-stone-200 bg-white shadow-2xl"><div className="bg-emerald-800 p-4 text-white"><div className="flex justify-between"><div><h2 className="text-sm font-bold">Chat with {chatProduct.farm}</h2><p className="mt-1 text-[10px] text-emerald-100">Discuss the listing and negotiate directly</p></div><button aria-label="Close chat" onClick={() => setChatProduct(null)}><X size={18} /></button></div></div><div className="flex-1 space-y-3 overflow-y-auto bg-stone-50 p-4">{chatMessages.length ? chatMessages.map((message, index) => <p key={index} className={`max-w-[85%] rounded-xl p-3 text-xs leading-5 ${message.from === "buyer" ? "ml-auto bg-emerald-700 text-white" : "bg-white text-stone-700"}`}>{message.text}</p>) : <p className="rounded-xl bg-white p-3 text-xs text-stone-600">Namaste! Ask a question about {chatProduct.name} or suggest a price.</p>}</div><form onSubmit={sendChat} className="flex gap-2 border-t border-stone-100 p-3"><input value={chatInput} onChange={(event) => setChatInput(event.target.value)} placeholder="Ask or suggest a price" className="field text-xs" /><button aria-label="Send message" className="rounded-lg bg-emerald-700 px-3 text-white"><Send size={15} /></button></form></div>}
  </div></Localized>;
}

export default function Workspace({ role, user, language, onLanguageChange, paymentDetails, setPaymentDetails, onLogout, onDeleteAccount }) {
  return role === "farmer"
    ? <SellerWorkspace user={user} language={language} onLanguageChange={onLanguageChange} paymentDetails={paymentDetails} setPaymentDetails={setPaymentDetails} onLogout={onLogout} onDeleteAccount={onDeleteAccount} />
    : <CustomerWorkspace user={user} language={language} onLanguageChange={onLanguageChange} paymentDetails={paymentDetails} setPaymentDetails={setPaymentDetails} onLogout={onLogout} onDeleteAccount={onDeleteAccount} />;
}
