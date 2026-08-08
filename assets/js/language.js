/**
 * Multi-Language i18n Translation Engine
 */
const LanguageManager = (() => {
    const STORAGE_KEY = 'cp_selected_language';

    const translations = {
        en: {
            appName: "CampusPulse",
            dashboard: "Dashboard",
            student: "Student",
            faculty: "Faculty",
            hod: "HOD",
            placement: "Placement Officer",
            admin: "Administrator",
            login: "Login",
            logout: "Logout",
            searchPlaceholder: "Search student, register no, activity...",
            addActivity: "Add New Activity",
            totalStudents: "Total Students",
            verifiedActivities: "Verified Activities",
            pendingApprovals: "Pending Approvals",
            placementReady: "Placement Ready",
            recentActivities: "Recent Activity Submissions",
            leaderboard: "Top Student Leaderboard",
            filterCategory: "Filter by Category",
            all: "All",
            approved: "Approved",
            pending: "Pending",
            rejected: "Rejected"
        },
        ta: {
            appName: "மாணவர் செயல்பாட்டு தளம்",
            dashboard: "டாஷ்போர்டு",
            student: "மாணவர்",
            faculty: "பேராசிரியர்",
            hod: "துறைத் தலைவர்",
            placement: "வேலைவாய்ப்பு அதிகாரி",
            admin: "நிர்வாகி",
            login: "உள்நுழை",
            logout: "வெளியேறு",
            searchPlaceholder: "மாணவர் பெயர், பதிவு எண் தேடுக...",
            addActivity: "புதிய செயல்பாடு சேர்க்க",
            totalStudents: "மொத்த மாணவர்கள்",
            verifiedActivities: "சரிபார்க்கப்பட்டவை",
            pendingApprovals: "நிலுவையில் உள்ளவை",
            placementReady: "வேலைக்குத் தயாரானோர்"
        },
        hi: {
            appName: "छात्र गतिविधि पोर्टल",
            dashboard: "डैशबोर्ड",
            student: "छात्र",
            faculty: "संकाय",
            hod: "विभागाध्यक्ष",
            placement: "प्लेसमेंट अधिकारी",
            admin: "प्रशासक",
            login: "लॉग इन",
            logout: "लॉग आउट",
            searchPlaceholder: "छात्र का नाम, पंजीकरण संख्या खोजें...",
            addActivity: "नया कार्य जोड़ें",
            totalStudents: "कुल छात्र",
            verifiedActivities: "सत्यापित गतिविधियाँ",
            pendingApprovals: "लंबित अनुमोदन",
            placementReady: "प्लेसमेंट के लिए तैयार"
        },
        te: {
            appName: "విద్యార్థి కార్యకలాపాల పోర్టల్",
            dashboard: "డాష్‌బోర్డ్",
            student: "విద్యార్థి",
            faculty: "ఫ్యాకల్టీ",
            hod: "హెచ్‌ఓడి",
            placement: "ప్లేస్‌మెంట్ అధికారి",
            admin: "అడ్మినిస్ట్రేటర్",
            login: "లాగిన్",
            logout: "లాగ్ అవుట్"
        },
        kn: {
            appName: "ವಿದ್ಯಾರ್ಥಿ ಚಟುವಟಿಕೆ ಪೋರ್ಟಲ್",
            dashboard: "ಡ್ಯಾಶ್‌ಬೋರ್ಡ್",
            student: "ವಿದ್ಯಾರ್ಥಿ",
            faculty: "ಪ್ರಾಧ್ಯಾಪಕರು",
            hod: "ವಿಭಾಗ ಮುಖ್ಯಸ್ಥರು",
            placement: "ಪ್ಲೇಸ್‌ಮೆಂಟ್ ಅಧಿಕಾರಿ",
            admin: "ಆಡಳಿತಾಧಿಕಾರಿ"
        },
        ml: {
            appName: "വിദ്യാർത്ഥി പ്രവർത്തന പോർട്ടൽ",
            dashboard: "ഡാഷ്‌ബോർഡ്",
            student: "വിദ്യാർത്ഥി",
            faculty: "അധ്യാപകൻ",
            hod: "എച്ച്.ഒ.ഡി",
            placement: "പ്ലേസ്‌മെന്റ് ഓഫീസർ",
            admin: "അഡ്മിനിസ്ട്രേറ്റർ"
        },
        mr: {
            appName: "विद्यार्थी उपक्रम पोर्टल",
            dashboard: "डॅशबोर्ड",
            student: "विद्यार्थी",
            faculty: "प्राध्यापक",
            hod: "विभागप्रमुख",
            placement: "प्लेसमेंट अधिकारी",
            admin: "प्रशासक"
        },
        gu: {
            appName: "વિદ્યાર્થી પ્રવૃત્તિ પોર્ટલ",
            dashboard: "ડેશબોર્ડ",
            student: "વિદ્યાર્થી",
            faculty: "અધ્યાપક",
            hod: "વિભાગીય વડા",
            placement: "પ્લેસમેન્ટ ઓફિસર",
            admin: "એડમિનિસ્ટ્રેટર"
        },
        bn: {
            appName: "ছাত্র কার্যক্রম পোর্টাল",
            dashboard: "ড্যাশবোর্ড",
            student: "ছাত্র",
            faculty: "শিক্ষক",
            hod: "বিভাগীয় প্রধান",
            placement: "প্লেসমেন্ট অফিসার",
            admin: "প্রশাসক"
        },
        pa: {
            appName: "ਵਿਦਿਆਰਥੀ ਗਤੀਵਿਧੀ ਪੋਰਟਲ",
            dashboard: "ਡੈਸ਼ਬੋਰਡ",
            student: "ਵਿਦਿਆਰਥੀ",
            faculty: "ਫੈਕਲਟੀ",
            hod: "ਐਚ.ਓ.ਡੀ",
            placement: "ਪਲੇਸਮੈਂਟ ਅਫਸਰ",
            admin: "ਪ੍ਰਬੰਧਕ"
        }
    };

    const getLang = () => localStorage.getItem(STORAGE_KEY) || 'en';

    const setLang = (langCode) => {
        if (!translations[langCode]) langCode = 'en';
        localStorage.setItem(STORAGE_KEY, langCode);
        applyTranslations(langCode);
    };

    const getText = (key) => {
        const lang = getLang();
        return (translations[lang] && translations[lang][key]) || translations['en'][key] || key;
    };

    const applyTranslations = (langCode) => {
        const elements = document.querySelectorAll('[data-i18n]');
        elements.forEach(el => {
            const key = el.getAttribute('data-i18n');
            const text = getText(key);
            if (el.tagName === 'INPUT' && el.getAttribute('placeholder')) {
                el.setAttribute('placeholder', text);
            } else {
                el.textContent = text;
            }
        });
    };

    const initLanguage = () => {
        const lang = getLang();
        applyTranslations(lang);
    };

    return {
        getLang,
        setLang,
        getText,
        initLanguage,
        translations
    };
})();

document.addEventListener('DOMContentLoaded', LanguageManager.initLanguage);
