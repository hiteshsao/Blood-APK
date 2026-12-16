# MyCityZone: Workflow aur Test Guide (Website + App)

Ye guide batati hai ki MyCityZone kaise kaam karta hai aur har hissa kaise test karna hai.
Isme website (mycityzone.com) aur Android app dono shaamil hain.

Har test mein teen hisse hain:

- **Kya karna hai:** aapke kadam.
- **Kya dikhna chahiye:** sahi result.
- **✅ / ❌:** test karte samay tick lagao.

---

## 0. Test se pehle taiyari

### 0.1 Kya chahiye

| Cheez | Kyu |
|---|---|
| 1 laptop/computer (Chrome) | Website test ke liye |
| 2 Android phone | Ek donor ka, ek patient ka (app test) |
| Naya APK dono phone mein | Purana APK naye badlav nahi dikhayega |
| 4 alag email ID | 4 test account banane ke liye |
| Admin account | Admin console test ke liye |

### 0.2 Test accounts (khud banao, live website pe)

| Naam (example) | Kaam | Blood group | Donor? |
|---|---|---|---|
| **Patient A** | Blood maangega, business ka maalik bhi | koi bhi | Nahi |
| **Donor B** | Request lega | **B+** | Haan |
| **Donor C** | Dusra donor (same group) | **B+** | Haan |
| **Donor D** | Alag group, request **nahi** milni chahiye | **A-** | Haan |
| **Admin** | Admin console | - | Nahi (admin donor nahi ban sakta) |

> ⚠️ Testing ke baad in test requests ko **Cancel** ya **Complete** kar dena, taaki asli donors ko galat alert na jaaye.
> Patient ka naam "TEST" se shuru karo (jaise "TEST Ramesh"), taaki admin pehchan sake.

### 0.3 Deploy check (har naye update ke baad)

1. GitHub pe PR **merge** karo.
2. Easypanel → **backend** → **Deploy** dabao → hara tick aane do.
3. Easypanel → **web** → **Deploy** dabao → hara tick aane do.
4. mycityzone.com ko **Ctrl + F5** se reload karo.
5. Nishaan: blood request form mein **"Area name"** likha dikhe, to naya code live hai.

> Auto Deploy abhi apne aap nahi chal raha, isliye Deploy haath se dabana padta hai.
> Easypanel ke **Deployment Trigger URL** kisi ko mat bhejna; ye password jaisa hai.

---

## 1. Poora workflow ek nazar mein

```
                ┌──────────────── BLOOD ────────────────┐
 Patient ──► Request / SOS banata hai
                │
                ▼
 Server ──► Same/compatible blood group + 25 km ke andar ke donors dhoondhta hai
           (jis donor ne location nahi di, use uske chune shehar ke beech mein maana jaata hai)
           (90 din mein donate kar chuka donor ko request NAHI jaati)
                │
                ▼
 Donor ──► Popup + notification ──► "I can help" ──► Accept
                │
                ▼
 Patient ──► Donor ka naam + phone + Call button ──► "Mark as Completed"
                │
                ▼
 Donor ──► "Thank you" notification, agle 90 din "Resting"

                ┌──────────── CITY DIRECTORY ───────────┐
 User ──► Search / area filter ──► Business kholo ──► Call / WhatsApp / Directions
      ──► Save ──► Review ──► "Get best price" enquiry
 Owner ──► Business form ──► Admin approve ──► Live ──► Enquiries / Offer / Timing

                ┌──────────────── ADMIN ────────────────┐
 Admin ──► Overview ▸ Live SOS ▸ Business approvals ▸ Users ▸ Blood requests
          ▸ Directory ▸ Reports ▸ Broadcast ▸ Activity log
 Admin SOS ──► matching donors ko popup + baaki SABHI users ko notification
```

### Blood ke niyam (yaad rakhne layak)

| Niyam | Value |
|---|---|
| Normal request kis tak jaati hai | Compatible blood group, 25 km ke andar |
| SOS | Pehle 25 km, koi na mile to 50 km |
| Ek patient ka ek samay mein | Sirf 1 active SOS |
| Blood donate ke baad aaram | 90 din |
| Platelets donate ke baad | 7 din (sirf "I can give platelets" ON wale donors ko) |
| Donor ka phone patient ko | Sirf donor ke Accept karne ke baad |
| Profile photo | Optional (zaroori nahi) |
| Area name | Haath se type karna hai |

---

## 2. Account aur Login

### Website

| # | Kya karna hai | Kya dikhna chahiye | ✅/❌ |
|---|---|---|---|
| 2.1 | mycityzone.com → **Register** → naam, email, phone, password bharo | Email pe 6 ankon ka code aata hai | |
| 2.2 | Code daalo | Account ban jaata hai, login ho jaata hai | |
| 2.3 | Logout → **Login** email + password se | Dashboard khulta hai | |
| 2.4 | Login page → **Forgot password** → email → code → naya password | Naye password se login ho jaata hai | |
| 2.5 | Galat password 1 baar | "Invalid email or password" jaisa error, crash nahi | |
| 2.6 | Profile → **Change password** | Purane password se login band, naye se chalu | |
| 2.7 | Profile → **Sign out of all devices** | Dusre browser/phone pe bhi logout ho jaata hai | |

### App

| # | Kya karna hai | Kya dikhna chahiye | ✅/❌ |
|---|---|---|---|
| 2.8 | App kholo → Sign up → code daalo | Home khulta hai, "Choose your city" → **Raigarh** chuno | |
| 2.9 | Website wale account se app mein login | Wahi naam, wahi data | |
| 2.10 | App → Forgot password | Code aata hai, naya password chalta hai | |

> Code email pe na aaye to: Brevo mein server IP authorize karna baaki hai (user side ka kaam).

---

## 3. Donor banna

| # | Kya karna hai | Kya dikhna chahiye | ✅/❌ |
|---|---|---|---|
| 3.1 | Website → Profile → **Become a donor** → blood group **B+**, umar | "You are now a blood donor" | |
| 3.2 | Photo **bina** daale donor bano | Ho jaana chahiye (photo optional hai) | |
| 3.3 | App → Profile → **Become a blood donor** → Enable | Badge **DONOR** ho jaata hai | |
| 3.4 | Umar 17 ya 66 daalo | Error: 18–65 saal hi chalega | |
| 3.5 | Donor → Profile → **Donor Availability** OFF | Home pe "Donor mode is OFF" | |
| 3.6 | Availability wapas ON karo | "You are available to donate" | |
| 3.7 | App → donor → location permission **Allow** | Kuch der mein location server pe chali jaati hai (koi message nahi aata) | |

---

## 4. Normal blood request (sabse zaroori test)

**Setup:** Patient A website pe, Donor B phone (app) pe, Donor C website pe, Donor D (A-) kahin bhi.

| # | Kaun | Kya karna hai | Kya dikhna chahiye | ✅/❌ |
|---|---|---|---|---|
| 4.1 | Patient A | Website → **Request blood** → naam "TEST Ramesh", **B+**, 2 unit, **Area name** type karo (jaise "Kotra Road") → Submit | "Request created. X nearby compatible donors notified" | |
| 4.2 | Patient A | Area name khaali chhod ke submit | Error: Area name zaroori hai | |
| 4.3 | Donor B (app) | App khuli rakho, 30 second ruko | **"BLOOD REQUEST"** popup: "B+ blood needed", unit, km, area | |
| 4.4 | Donor C (website) | Website pe login, 30 second ruko | Website pe bhi **"BLOOD REQUEST"** popup | |
| 4.5 | Donor D (A-) | Login karke ruko | **Koi popup nahi** (B+ ko A- nahi chalta) | |
| 4.6 | Donor B | Bell 🔔 dabao | "B+ blood needed near you" notification | |
| 4.7 | Donor B | Popup → **I can help** → **Accept** | Patient ka naam, phone, call button dikhta hai | |
| 4.8 | Patient A | Recipient Dashboard kholo | Donor B ka naam + **Call** button | |
| 4.9 | Patient A | Bell 🔔 | "A donor accepted your request" | |
| 4.10 | Donor C | Wahi request kholo | Request abhi bhi dikh sakti hai (2 unit chahiye the) | |
| 4.11 | Patient A | **Mark as Completed** | Status COMPLETED | |
| 4.12 | Donor B | Bell 🔔 | "Thank you for saving a life" | |
| 4.13 | Donor B (app) | Home dekho | **"Resting after your donation"** + agli tareekh (90 din baad) | |
| 4.14 | Patient A | Nayi B+ request banao | Donor B ko popup **nahi** aana chahiye (aaram ke din) | |

### Cancel wala test

| # | Kaun | Kya karna hai | Kya dikhna chahiye | ✅/❌ |
|---|---|---|---|---|
| 4.15 | Patient A | Nayi request → **Cancel** | Status CANCELLED | |
| 4.16 | Donor C | Bell 🔔 | "Blood request cancelled" | |

### Platelets

| # | Kaun | Kya karna hai | Kya dikhna chahiye | ✅/❌ |
|---|---|---|---|---|
| 4.17 | Donor C | Profile → **I can give platelets** ON | Save ho jaata hai | |
| 4.18 | Patient A | Request → **Platelets** chuno | Sirf platelets ON wale donors ko jaati hai | |

---

## 5. Emergency SOS

| # | Kaun | Kya karna hai | Kya dikhna chahiye | ✅/❌ |
|---|---|---|---|---|
| 5.1 | Patient A (website) | Upar laal **EMERGENCY SOS** → form → **Send Emergency SOS** | "SOS LIVE STATUS" screen, "X donors notified within 25 km" | |
| 5.2 | Patient A (app) | Neeche beech wala laal **SOS** button | Wahi SOS form, bhejne pe live status | |
| 5.3 | Donor B/C | Ruko | Laal **"SOS ALERT"** popup, "needed now" | |
| 5.4 | Patient A | Dusra SOS bhejne ki koshish | Error: pehle wala SOS active hai | |
| 5.5 | Donor | Accept | Patient ki live status screen pe donor dikhta hai (10 sec mein refresh) | |
| 5.6 | Patient A | **Cancel SOS Broadcast** | SOS band | |
| 5.7 | Bina login | Website → EMERGENCY SOS | Register page pe le jaata hai | |

### Admin ka SOS (naya)

| # | Kaun | Kya karna hai | Kya dikhna chahiye | ✅/❌ |
|---|---|---|---|---|
| 5.8 | Admin | Website → **EMERGENCY SOS** | Form khulta hai ("member account" wala error **nahi**) | |
| 5.9 | Admin | B+ SOS bhejo | Matching donors ko SOS popup | |
| 5.10 | Patient A / Donor D | Bell 🔔 | **"SOS: B+ blood needed urgently"** (sabko jaata hai) | |
| 5.11 | Admin | SOS Cancel karo | Band ho jaata hai | |

---

## 6. Find Donors, Blood Banks, Hospitals

| # | Kya karna hai | Kya dikhna chahiye | ✅/❌ |
|---|---|---|---|
| 6.1 | Website → **Find Donors** → blood group chuno | Donors ki list (phone chhupa hua) | |
| 6.2 | App → Home → **Nearby Donors** | Map (OpenStreetMap) + list, crash nahi | |
| 6.3 | App → **Blood Banks** | Raigarh ke blood bank, call button | |
| 6.4 | App → **Hospitals** | Hospital list | |
| 6.5 | Website → **Blood Requests** | Khuli requests ki list | |
| 6.6 | Kisi request pe **Report Fake Request** → kaaran likho | Report chali jaati hai (admin ke Reports mein dikhegi) | |

---

## 7. City Directory

### Aam user

| # | Kya karna hai | Kya dikhna chahiye | ✅/❌ |
|---|---|---|---|
| 7.1 | Website → **Directory** → "electrician" search | Electricians ki list | |
| 7.2 | Area filter chuno (jaise Kotra Road) | Sirf us area ke business | |
| 7.3 | Ek business kholo | Call / WhatsApp / Directions / Share buttons | |
| 7.4 | **Call** dabao (phone pe) | Phone ka dialer khulta hai | |
| 7.5 | ❤️ **Save** | Directory → **Saved** mein dikhta hai | |
| 7.6 | **Write a review** → 4 star + likho | Review dikhne lagta hai | |
| 7.7 | **Get best price** → "Inverter fitting ka rate" → Send | "Enquiry sent" | |
| 7.8 | App → Home → directory search box | Wahi results app mein | |
| 7.9 | App → Saved → **My enquiries** | Bheji hui enquiry dikhti hai | |

### Business maalik (Patient A)

| # | Kya karna hai | Kya dikhna chahiye | ✅/❌ |
|---|---|---|---|
| 7.11 | Website → **My Business** → form: naam "TEST Sahu Electricals", category, **Area name**, phone, logo/photo → **Send for approval** | "Waiting for approval" | |
| 7.12 | Directory mein search | Approval se pehle **nahi** dikhna chahiye | |
| 7.13 | (Admin approve ke baad) search | Business dikhta hai, photo ke saath | |
| 7.14 | App → Profile → **My business** | Business Dashboard: Open now switch, Edit, Live listing | |
| 7.15 | Customer enquiries | Section 7.7 wali enquiry "1 new" | |
| 7.16 | **Add offer** ("10% off") | Listing pe offer dikhta hai | |
| 7.17 | **Open now** switch OFF | Listing pe "Closed" | |
| 7.18 | WhatsApp / Instagram / Website link jodo | Listing pe buttons | |

---

## 8. Admin console (website → /admin)

| # | Kya karna hai | Kya dikhna chahiye | ✅/❌ |
|---|---|---|---|
| 8.1 | Admin login | Seedha **Admin console** khulta hai | |
| 8.2 | Navbar dekho | **My Business nahi** dikhna chahiye; EMERGENCY SOS dikhna chahiye | |
| 8.3 | Profile kholo | Badge **ADMIN**; Become donor / Launch business / Delete account **nahi**; Change password **hai** | |
| 8.4 | **Overview** | Users, donors, open requests, charts | |
| 8.5 | **Live SOS** | Chalu SOS ki list | |
| 8.6 | **Business approvals** → TEST business → **Approve** | "approved and live" | |
| 8.7 | Ek aur business → **Reject** | Owner ko pata chalta hai, directory mein nahi | |
| 8.8 | **Users** → search → **Block** → phir **Unblock** | Block hua user login nahi kar paata; unblock ke baad kar paata hai | |
| 8.9 | **Blood requests** | Saari requests, status ke saath | |
| 8.10 | **Directory** | Listing ya area ko hide/show | |
| 8.11 | **Reports** | Test 6.6 wali report | |
| 8.12 | **Broadcast** → "Everyone" → title + message → Preview → Send | Sabke bell mein sandesh | |
| 8.13 | **Activity log** | Admin ke kaam (approve, broadcast) likhe hue | |
| 8.14 | Export (CSV) | File download, "Area name" column | |
| 8.15 | Aam user se `/admin` kholo | Andar **nahi** jaane deta | |

---

## 9. Notifications

| # | Kya karna hai | Kya dikhna chahiye | ✅/❌ |
|---|---|---|---|
| 9.1 | Website bell 🔔 (laptop) | List khulti hai, laal number | |
| 9.2 | Website bell 🔔 (phone browser) | List **khulni** chahiye (pehle nahi khulti thi) | |
| 9.3 | **Mark all read** | Laal number gayab | |
| 9.4 | App → bell | Wahi notifications | |
| 9.5 | App **band** ho, request bhejo | Phone pe push notification. ⚠️ **Production FCM key lagne ke baad hi** | |

---

## 10. Profile

| # | Kya karna hai | Kya dikhna chahiye | ✅/❌ |
|---|---|---|---|
| 10.1 | Edit Profile → naam/phone badlo → Save | Naya naam dikhta hai | |
| 10.2 | Photo lagao / badlo | Photo dikhti hai | |
| 10.3 | Photo **na** lagao | Koi rok nahi, sirf "optional" hint | |
| 10.4 | Aam user → **Delete My Account** → Yes | Logout, wapas login nahi ho sakta | |
| 10.5 | Website ko phone/tablet size mein kholo | Menu (☰) mein saare link, bell, logout | |

---

## 11. Galti ho to kya dekhein

| Problem | Pehle ye check karo |
|---|---|
| Donor ko request/popup nahi aa rahi | Blood group compatible hai? Donor ne 90 din mein donate kiya? Availability ON hai? Request bhejne wala khud wahi donor to nahi? Donor ne shehar (Raigarh) chuna hai? |
| Website pe purana design | Easypanel → web → **Deploy** kiya? Ctrl + F5 |
| Email pe code nahi aaya | Spam folder; Brevo mein server IP authorize |
| App band hone pe notification nahi | Production FCM key abhi baaki hai |
| App mein naya badlav nahi dikha | Naya APK install kiya? |
| Admin console nahi khulta | Account ka role ADMIN hai? |

---

## 12. Test report ka format

Har test ke baad ye bharo aur bhejo:

```
Test number: 4.3
Kahan: App (Android) / Website (laptop) / Website (phone)
Account: Donor B
Kya kiya: ...
Kya hona chahiye tha: ...
Kya hua: ...
Screenshot: (password/token/URL chhupa ke)
```
