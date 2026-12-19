import React, { createContext, useContext, useMemo, useState } from "react";

const TRANSLATIONS = {
  en: {
    langName: "EN",
    searchPlaceholder: "Search food, bakeries or restaurants...",
    orders: "Orders",
    impact: "Impact",
    rewards: "Rewards",
    heroBadge: "Hyperlocal Surplus Delivery • Ahmedabad & Gandhinagar",
    heroTitle: "Rescue delicious food.",
    heroHighlight: "Save up to 70%.",
    heroDesc:
      "Order discounted surplus food from restaurants, bakeries, cafes, and small food businesses across Ahmedabad & Gandhinagar — delivered by registered ReBite partners before the safety cutoff.",
    grabEndingSoon: "Grab Ending Soon",
    browseAllDeals: "Browse All Deals",
    nearbyTitle: "Nearby Surplus Discovery",
    howItWorks: "How ReBite Works",
    flashDeals: "Flash Deals — Ending Soon",
    partnerKitchens: "Partner Kitchens & Bakeries",
    allDeals: "All Rescue Deals",
    vegOnly: "Veg Only",
    nonVeg: "Non-Veg",
    endingSoon: "Ending < 2h",
    chatbotGreeting: "Hi! I'm ReBite Assistant. Ask me about orders, safety cutoffs, coupons, wallet cashback, NGO donations, or bulk orders.",
    chatbotPlaceholder: "Ask ReBite Assistant...",
    myProfile: "My Profile & Addresses",
    helpSupport: "Help & Complaints",
    adminConsole: "Admin Console",
    logout: "Log Out",
  },
  hi: {
    langName: "हिं",
    searchPlaceholder: "खाना, बेकरी या रेस्टोरेंट खोजें...",
    orders: "ऑर्डर",
    impact: "प्रभाव",
    rewards: "रिवॉर्ड्स",
    heroBadge: "हाइपरलोकल सरप्लस डिलीवरी • अहमदाबाद और गांधीनगर",
    heroTitle: "स्वादिष्ट भोजन बचाएं।",
    heroHighlight: "70% तक बचाएं।",
    heroDesc:
      "अहमदाबाद और गांधीनगर के रेस्टोरेंट, बेकरी, कैफे और छोटे फूड बिज़नेस से सुरक्षित सरप्लस भोजन ऑर्डर करें — ReBite डिलीवरी पार्टनर्स द्वारा डिलीवर किया जाता है।",
    grabEndingSoon: "जल्द समाप्त होने वाले डील्स",
    browseAllDeals: "सभी डील्स देखें",
    nearbyTitle: "पास का सरप्लस भोजन",
    howItWorks: "ReBite कैसे काम करता है",
    flashDeals: "फ्लैश डील्स — जल्द समाप्त",
    partnerKitchens: "पार्टनर किचन और बेकरी",
    allDeals: "सभी रेस्क्यू डील्स",
    vegOnly: "केवल शाकाहारी",
    nonVeg: "मांसाहारी",
    endingSoon: "2 घंटे से कम",
    chatbotGreeting: "नमस्ते! मैं ReBite सहायक हूँ। ऑर्डर, सुरक्षा कटऑफ, कूपन, वॉलेट कैशबैक, NGO दान या बल्क ऑर्डर के बारे में पूछें।",
    chatbotPlaceholder: "ReBite सहायक से पूछें...",
    myProfile: "मेरी प्रोफ़ाइल और पते",
    helpSupport: "सहायता और शिकायत",
    adminConsole: "एडमिन कंसोल",
    logout: "लॉग आउट",
  },
  gu: {
    langName: "ગુજ",
    searchPlaceholder: "ખોરાક, બેકરી અથવા રેસ્ટોરન્ટ શોધો...",
    orders: "ઓર્ડર",
    impact: "અસર",
    rewards: "રિવોર્ડ્સ",
    heroBadge: "હાઇપરલોકલ સરપ્લસ ડિલિવરી • અમદાવાદ અને ગાંધીનગર",
    heroTitle: "સ્વાદિષ્ટ ખોરાક બચાવો.",
    heroHighlight: "70% સુધી બચાવો.",
    heroDesc:
      "અમદાવાદ અને ગાંધીનગરની રેસ્ટોરન્ટ, બેકરી, કાફે અને નાના ફૂડ બિઝનેસમાંથી સુરક્ષિત સરપ્લસ ખોરાક મંગાવો — ReBite ડિલિવરી પાર્ટનર્સ દ્વારા ઘરે પહોંચાડવામાં આવે છે.",
    grabEndingSoon: "ટૂંક સમયમાં સમાપ્ત થતી ડીલ્સ",
    browseAllDeals: "બધી ડીલ્સ જુઓ",
    nearbyTitle: "નજીકનો સરપ્લસ ખોરાક",
    howItWorks: "ReBite કેવી રીતે કામ કરે છે",
    flashDeals: "ફ્લેશ ડીલ્સ — ટૂંક સમયમાં સમાપ્ત",
    partnerKitchens: "પાર્ટનર કિચન અને બેકરી",
    allDeals: "બધી રેસ્ક્યુ ડીલ્સ",
    vegOnly: "માત્ર શાકાહારી",
    nonVeg: "માંસાહારી",
    endingSoon: "2 કલાકથી ઓછું",
    chatbotGreeting: "નમસ્તે! હું ReBite સહાયક છું. ઓર્ડર, સેફ્ટી કટઓફ, કૂપન, વોલેટ કેશબેક, NGO દાન અથવા બલ્ક ઓર્ડર વિશે પૂછો.",
    chatbotPlaceholder: "ReBite સહાયકને પૂછો...",
    myProfile: "મારી પ્રોફાઇલ અને સરનામાં",
    helpSupport: "મદદ અને ફરિયાદ",
    adminConsole: "એડમિન કન્સોલ",
    logout: "લોગ આઉટ",
  },
};

const LanguageContext = createContext({
  lang: "en",
  setLang: () => {},
  t: (key) => TRANSLATIONS.en[key] || key,
  languages: ["en", "hi", "gu"],
});

export function LanguageProvider({ children }) {
  const [lang, setLangState] = useState(() => {
    try {
      const saved = localStorage.getItem("rebite_lang");
      return saved && TRANSLATIONS[saved] ? saved : "en";
    } catch {
      return "en";
    }
  });

  const setLang = (next) => {
    if (!TRANSLATIONS[next]) return;
    setLangState(next);
    try {
      localStorage.setItem("rebite_lang", next);
    } catch {
      // ignore storage errors
    }
  };

  const value = useMemo(
    () => ({
      lang,
      setLang,
      t: (key) => TRANSLATIONS[lang]?.[key] || TRANSLATIONS.en[key] || key,
      languages: [
        { code: "en", label: "EN" },
        { code: "hi", label: "हिंदी" },
        { code: "gu", label: "ગુજરાતી" },
      ],
    }),
    [lang]
  );

  return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>;
}

// eslint-disable-next-line react-refresh/only-export-components
export const useLanguage = () => useContext(LanguageContext);
