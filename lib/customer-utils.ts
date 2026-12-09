/**
 * Domain helpers for B2B clinic/store customers.
 *
 * The backend Customer schema stores `firstName` (required), `lastName` (optional),
 * and `city` (optional). Historically users entered clinic/store names across
 * `firstName` / `lastName` (or put the city in `lastName`, e.g.
 * `firstName: "ABBAS HOMEO STORE"`, `lastName: "khanawal"`).
 *
 * These helpers map existing records cleanly to `{ businessName, contactPerson, city }`
 * without data loss and generate reliable 2-letter avatar initials from the
 * business name while ignoring trailing city names.
 */

export interface CustomerNameFieldsInput {
  firstName?: string | null;
  lastName?: string | null;
  city?: string | null;
}

export interface MappedCustomerBusinessFields {
  businessName: string;
  contactPerson: string;
  city: string;
}

/**
 * Common Pakistani cities/towns (including frequent spelling variants such as
 * "khanawal" for "khanewal") so trailing city names in legacy records are
 * recognized and ignored during initial generation or cleanly mapped to `city`.
 */
const SINGLE_WORD_CITIES = new Set([
  "abbottabad",
  "arifwala",
  "attock",
  "bahawalnagar",
  "bahawalpur",
  "bannu",
  "bhakkar",
  "bhalwal",
  "bhawana",
  "bhera",
  "burewala",
  "chakwal",
  "chichawatni",
  "chiniot",
  "chishtian",
  "chunian",
  "daska",
  "depalpur",
  "dgk",
  "dina",
  "duniyapur",
  "dunyapur",
  "faisalabad",
  "gilgit",
  "gojra",
  "gujranwala",
  "gujrat",
  "gwadar",
  "hafizabad",
  "haroonabad",
  "hasilpur",
  "hyderabad",
  "islamabad",
  "jahanian",
  "jalalpur",
  "jaranwala",
  "jhang",
  "jhelum",
  "kabirwala",
  "kamalia",
  "kamoke",
  "karachi",
  "kasur",
  "khanawal",
  "khanewal",
  "khanpur",
  "kharian",
  "khurrianwala",
  "khushab",
  "kohat",
  "lahore",
  "lalamusa",
  "lalian",
  "larkana",
  "layyah",
  "lodhran",
  "mailsi",
  "malakwal",
  "mardan",
  "mianwali",
  "mirpur",
  "multan",
  "muridke",
  "muzaffarabad",
  "muzaffargarh",
  "narowal",
  "nawabshah",
  "okara",
  "pakpattan",
  "patoki",
  "pattoki",
  "peshawar",
  "phalia",
  "quetta",
  "rahimyar",
  "rajanpur",
  "rawalpindi",
  "ryk",
  "sadiqabad",
  "sahiwal",
  "sambrial",
  "samundri",
  "sargodha",
  "shahkot",
  "shahpur",
  "sheikhupura",
  "shorkot",
  "shujabad",
  "sialkot",
  "sibi",
  "sillanwali",
  "skardu",
  "sohawa",
  "sukkur",
  "swat",
  "talagang",
  "tandlianwala",
  "taunsa",
  "taxila",
  "turbat",
  "vehari",
  "wazirabad",
  "zhob",
]);

const MULTI_WORD_CITIES = [
  "dera ghazi khan",
  "dera ismail khan",
  "rahim yar khan",
  "toba tek singh",
  "mandi bahauddin",
  "pind dadan khan",
  "ahmadpur sial",
  "pindi bhattian",
  "nankana sahib",
  "sarai alamgir",
  "renala khurd",
  "hassan abdal",
  "mian channu",
  "sangla hill",
  "chak jhumra",
  "fort abbas",
  "fateh jang",
  "kot momin",
  "pir mahal",
  "wah cantt",
  "kot addu",
  "dg khan",
  "di khan",
];

const BUSINESS_SUFFIX_WORDS = new Set([
  "agencies",
  "agency",
  "associates",
  "bros",
  "brothers",
  "care",
  "center",
  "centre",
  "chemist",
  "chemists",
  "clinic",
  "clinics",
  "co",
  "company",
  "corp",
  "dawakhana",
  "dispensary",
  "distribution",
  "distributor",
  "distributors",
  "drug",
  "druggist",
  "druggists",
  "enterprise",
  "enterprises",
  "hall",
  "health",
  "healthcare",
  "homeo",
  "homeopathic",
  "homoeo",
  "homoeopathic",
  "hospital",
  "hospitals",
  "house",
  "lab",
  "laboratories",
  "laboratory",
  "labs",
  "ltd",
  "mart",
  "medical",
  "medicine",
  "medicines",
  "medico",
  "medicos",
  "pharma",
  "pharmacies",
  "pharmacy",
  "point",
  "pvt",
  "sons",
  "store",
  "stores",
  "surgical",
  "traders",
  "trading",
]);

const NON_MEANINGFUL_WORDS = new Set([
  "a",
  "an",
  "and",
  "at",
  "dr",
  "for",
  "hakeem",
  "hakim",
  "in",
  "mr",
  "mrs",
  "ms",
  "of",
  "the",
  "to",
]);

function normalizeToken(value: string): string {
  return value
    .toLowerCase()
    .replace(/^[^a-z0-9]+|[^a-z0-9]+$/gi, "")
    .replace(/\s+/g, " ")
    .trim();
}

export function isKnownCity(value: string): boolean {
  const normalized = normalizeToken(value);
  if (!normalized) return false;
  return (
    SINGLE_WORD_CITIES.has(normalized) || MULTI_WORD_CITIES.includes(normalized)
  );
}

function isBusinessSuffixFragment(value: string): boolean {
  const tokens = value
    .trim()
    .split(/\s+/)
    .map(normalizeToken)
    .filter(Boolean);
  if (tokens.length === 0) return false;
  return tokens.some((token) => BUSINESS_SUFFIX_WORDS.has(token));
}

/**
 * Strips a trailing city name (either matching `explicitCity` or a known city)
 * from a business name string, preserving at least one leading word.
 */
export function stripTrailingCity(
  rawName: string,
  explicitCity?: string | null,
): { name: string; extractedCity: string } {
  const trimmed = rawName.trim().replace(/[,\-–—]+$/g, "").trim();
  if (!trimmed) return { name: "", extractedCity: "" };

  const words = trimmed.split(/\s+/);
  if (words.length <= 1) {
    return { name: trimmed, extractedCity: "" };
  }

  // 1. Check explicit city first (supports any custom city name, multi-word or single-word)
  const normalizedExplicit = normalizeToken(explicitCity ?? "");
  if (normalizedExplicit) {
    const explicitWords = normalizedExplicit.split(" ");
    if (words.length > explicitWords.length) {
      const tail = words
        .slice(words.length - explicitWords.length)
        .map(normalizeToken)
        .join(" ");
      if (tail === normalizedExplicit) {
        const leading = words
          .slice(0, words.length - explicitWords.length)
          .join(" ")
          .replace(/[,\-–—]+$/g, "")
          .trim();
        if (leading) {
          return {
            name: leading,
            extractedCity: words
              .slice(words.length - explicitWords.length)
              .join(" ")
              .replace(/^[^a-z0-9]+|[^a-z0-9]+$/gi, ""),
          };
        }
      }
    }
  }

  // 2. Check known multi-word cities at the end
  for (const multiCity of MULTI_WORD_CITIES) {
    const cityWords = multiCity.split(" ");
    if (words.length > cityWords.length) {
      const tail = words
        .slice(words.length - cityWords.length)
        .map(normalizeToken)
        .join(" ");
      if (tail === multiCity) {
        const leading = words
          .slice(0, words.length - cityWords.length)
          .join(" ")
          .replace(/[,\-–—]+$/g, "")
          .trim();
        if (leading) {
          return {
            name: leading,
            extractedCity: words
              .slice(words.length - cityWords.length)
              .join(" ")
              .replace(/^[^a-z0-9]+|[^a-z0-9]+$/gi, ""),
          };
        }
      }
    }
  }

  // 3. Check known single-word cities at the end
  const lastWord = words[words.length - 1];
  const normalizedLast = normalizeToken(lastWord);
  if (SINGLE_WORD_CITIES.has(normalizedLast)) {
    const leading = words
      .slice(0, -1)
      .join(" ")
      .replace(/[,\-–—]+$/g, "")
      .trim();
    if (leading) {
      return {
        name: leading,
        extractedCity: lastWord.replace(/^[^a-z0-9]+|[^a-z0-9]+$/gi, ""),
      };
    }
  }

  return { name: trimmed, extractedCity: "" };
}

/**
 * Maps a backend Customer record (`firstName`, `lastName`, `city`) into
 * B2B domain fields (`businessName`, `contactPerson`, `city`) without data loss.
 */
export function mapCustomerToBusinessFields(
  customer: CustomerNameFieldsInput,
): MappedCustomerBusinessFields {
  const firstName = (customer.firstName ?? "").trim();
  const lastName = (customer.lastName ?? "").trim();
  const existingCity = (customer.city ?? "").trim();

  if (!lastName) {
    if (!existingCity) {
      const { name, extractedCity } = stripTrailingCity(firstName);
      return {
        businessName: name,
        contactPerson: "",
        city: extractedCity,
      };
    }
    return {
      businessName: firstName,
      contactPerson: "",
      city: existingCity,
    };
  }

  // Legacy record where a city name was placed into `lastName`
  const lastMatchesExistingCity =
    existingCity.length > 0 &&
    normalizeToken(lastName) === normalizeToken(existingCity);
  if (lastMatchesExistingCity || isKnownCity(lastName)) {
    return {
      businessName: firstName,
      contactPerson: "",
      city: existingCity || lastName,
    };
  }

  // Legacy record where the business name was split across `firstName` + `lastName`
  // (e.g. "Al-Shifa" + "Clinic", "City" + "Pharmacy")
  if (isBusinessSuffixFragment(lastName)) {
    return {
      businessName: `${firstName} ${lastName}`.trim(),
      contactPerson: "",
      city: existingCity,
    };
  }

  // Standard record: `firstName` is Business / Clinic Name, `lastName` is Contact Person
  return {
    businessName: firstName,
    contactPerson: lastName,
    city: existingCity,
  };
}

/**
 * Generates 1–2 character avatar initials from the first two meaningful
 * words (or letters of a single meaningful word) of the business name,
 * ignoring trailing city names and common prefixes/connectors.
 */
export function getCustomerInitials(input: CustomerNameFieldsInput): string {
  const mapped = mapCustomerToBusinessFields(input);
  const { name: cleanedBusinessName } = stripTrailingCity(
    mapped.businessName,
    mapped.city,
  );

  if (!cleanedBusinessName) return "?";

  const rawTokens = cleanedBusinessName
    .split(/\s+/)
    .map((token) => token.replace(/^[^a-z0-9]+|[^a-z0-9]+$/gi, ""))
    .filter((token) => /[a-z0-9]/i.test(token));

  if (rawTokens.length === 0) return "?";

  const meaningfulTokens = rawTokens.filter((token) => {
    const lower = token.toLowerCase().replace(/\./g, "");
    if (lower === "m/s") return false;
    return !NON_MEANINGFUL_WORDS.has(lower);
  });

  const tokens = meaningfulTokens.length > 0 ? meaningfulTokens : rawTokens;

  if (tokens.length >= 2) {
    const firstChar = tokens[0].replace(/[^a-z0-9]/gi, "")[0] ?? tokens[0][0];
    const secondChar = tokens[1].replace(/[^a-z0-9]/gi, "")[0] ?? tokens[1][0];
    return `${firstChar}${secondChar}`.toUpperCase();
  }

  const singleClean = tokens[0].replace(/[^a-z0-9]/gi, "");
  if (singleClean.length >= 2) return singleClean.slice(0, 2).toUpperCase();
  if (singleClean.length === 1) return singleClean.toUpperCase();
  return "?";
}
