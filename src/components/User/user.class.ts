import {Role} from "../../constants/roles";

import * as TEXT from "../../constants/text";
import {AuthUser} from "../Session/authUser.class";
import {UserPublicProfile} from "./user.public.profile.class";

import {resizeImage} from "../Shared/imageResize";
import {FieldValidationError} from "../Shared/fieldValidation.error.class";
import DatabaseService from "../Database/DatabaseService";

/**
 * Meldung, mit der `find_user_id_by_email` das Stundenlimit für Suchen meldet
 * (siehe `20260401000003_functions.sql`). Die Funktion wirft sie ohne eigenen
 * Fehlercode, darum erkennt die App sie am Text.
 */
const EMAIL_LOOKUP_RATE_LIMIT_MESSAGE = "Rate-Limit erreicht.";

/**
 * Prüft, ob die Suche nach einer E-Mail-Adresse am Stundenlimit scheiterte.
 *
 * @param error Fehler aus `UserRepository.findByEmail`.
 * @returns `true` beim Stundenlimit, sonst `false`.
 * @example
 * isEmailLookupRateLimitError({code: "P0001", message: "Rate-Limit erreicht. Bitte später erneut versuchen."}) // true
 */
const isEmailLookupRateLimitError = (error: unknown): boolean =>
  typeof error === "object" &&
  error !== null &&
  "message" in error &&
  typeof error.message === "string" &&
  error.message.startsWith(EMAIL_LOOKUP_RATE_LIMIT_MESSAGE);

/**
 * Kurzform eines Users für Anzeige im Kontext (Kommentar, Koch, usw.).
 *
 * @param userUid - UID des Users
 * @param displayName - Anzeigename des Users
 * @param pictureSrc - Bild-URL des Profilbildes
 * @param motto - Motto des Users
 */
export interface UserShort {
  userUid: string;
  displayName: string;
  pictureSrc: string;
  motto: string;
}

/**
 * Übersichtsstruktur für die Admin-Benutzerübersicht.
 * Wird von User.getUsersOverview() zurückgegeben.
 */
export interface UserOverviewStructure {
  uid?: User["uid"];
  firstName: User["firstName"];
  lastName: User["lastName"];
  displayName: UserPublicProfile["displayName"];
  email: User["email"];
  memberId: UserPublicProfile["memberId"];
  memberSince: Date;
}

/**
 * Vollständiges Benutzerprofil — vereint User (privat) und UserPublicProfile (öffentlich).
 */
export interface UserFullProfile extends User, UserPublicProfile {}

/** Parameter für {@link User.registerSignIn} */
interface RegisterSignIn {
  /** DatabaseService-Instanz für Supabase-Zugriff */
  database: DatabaseService;
  /** Der angemeldete Benutzer */
  authUser: AuthUser;
}

/** Parameter für {@link User.getUidByEmail} */
interface GetUidByEmail {
  /** DatabaseService-Instanz für Supabase-Zugriff */
  database: DatabaseService;
  /** E-Mail-Adresse zum Suchen */
  email: string;
  /** Optionale Event-ID für Koch-Berechtigungsprüfung */
  eventId?: string;
}

/** Parameter für {@link User.getUser} */
interface GetUser {
  /** DatabaseService-Instanz für Supabase-Zugriff */
  database: DatabaseService;
  /** UID des gesuchten Users */
  uid: string;
}

/** Parameter für {@link User.getUsersOverview} */
interface GetUsersOverview {
  /** DatabaseService-Instanz für Supabase-Zugriff */
  database: DatabaseService;
}

/** Parameter für {@link User.getPublicProfile} */
interface GetPublicProfile {
  /** DatabaseService-Instanz für Supabase-Zugriff */
  database: DatabaseService;
  /** UID des gesuchten Users */
  uid: string;
}

/** Parameter für {@link User.getFullProfile} */
interface GetFullProfile {
  /** DatabaseService-Instanz für Supabase-Zugriff */
  database: DatabaseService;
  /** UID des gesuchten Users */
  uid: string;
}

/** Parameter für {@link User.saveFullProfile} */
interface SaveFullProfile {
  /** DatabaseService-Instanz für Supabase-Zugriff */
  database: DatabaseService;
  /** Das zu speichernde Benutzerprofil */
  userProfile: UserFullProfile;
  /** Der angemeldete Benutzer */
  authUser: AuthUser;
  /** Optionales lokales Bild zum Hochladen */
  localPicture?: File | null;
}

/** Parameter für {@link User.uploadPicture} */
interface UploadPicture {
  /** DatabaseService-Instanz (für Supabase Storage) */
  database: DatabaseService;
  /** Die hochzuladende Bilddatei */
  file: File;
  /** Der angemeldete Benutzer */
  authUser: AuthUser;
}

/** Parameter für {@link User.deletePicture} */
interface DeletePicture {
  /** DatabaseService-Instanz für Supabase-Zugriff */
  database: DatabaseService;
  /** Der angemeldete Benutzer */
  authUser: AuthUser;
}

/** Parameter für {@link User.updateRoles} */
interface UpdateRoles {
  /** DatabaseService-Instanz für Supabase-Zugriff */
  database: DatabaseService;
  /** UID des Benutzers, dessen Rollen geändert werden */
  userUid: User["uid"];
  /** Die neuen Rollen */
  newRoles: User["roles"];
  /** Der angemeldete Admin-Benutzer */
  authUser: AuthUser;
}

/** Parameter für {@link User.updateStats} */
interface UpdateStats {
  /** DatabaseService-Instanz für Supabase-Zugriff */
  database: DatabaseService;
  /** UID des Benutzers (Firebase UID / PK in users) */
  userUid: User["uid"];
  /** Wert um den no_found_bugs geändert wird (+1 oder -1) */
  statsValue: number;
}

/**
 * Zentrale Service-Klasse für Benutzeroperationen.
 *
 * Delegiert die meisten DB-Operationen an das UserRepository (Supabase/Postgres).
 */
export class User {
  uid: string;
  firstName: string;
  lastName: string;
  email: string;
  noLogins: number;
  roles: Role[];
  /** Newsletter-Abmeldung (true = keine Mail-Konsolen-Versände mehr erhalten) */
  newsletterOptOut: boolean;
  /* =====================================================================
  // Konstruktor
  // ===================================================================== */
  constructor() {
    this.uid = "";
    this.firstName = "";
    this.lastName = "";
    this.email = "";
    this.noLogins = 0;
    this.roles = [];
    this.newsletterOptOut = false;
  }
  /* =====================================================================
    // Objekt erzeugen
    // ===================================================================== */
  /**
   * Erzeugt eine User-Instanz aus einem bestehenden User-Objekt.
   *
   * @param user - Quell-User mit uid, firstName, lastName, email, noLogins
   * @returns Neue User-Instanz mit kopierten Werten
   */
  static factory({uid, firstName, lastName, email, noLogins}: User) {
    const user = new User();

    user.uid = uid;
    user.firstName = firstName;
    user.lastName = lastName;
    user.email = email;
    user.noLogins = noLogins;
    return user;
  }

  /* =====================================================================
  // Übersicht aller User holen
  // ===================================================================== */
  /**
   * Lädt die Benutzerübersicht für die Admin-Seite.
   *
   * @param database - DatabaseService-Instanz
   * @returns Array mit Benutzerübersichtsdaten
   */
  static getUsersOverview = async ({database}: GetUsersOverview) => {
    const users = database.users;
    return await users.findOverview();
  };

  /* =====================================================================
  // Letztes Login updaten und Anzahl Logins hochzählen
  // ===================================================================== */
  /**
   * Registriert einen erfolgreichen Login (zählt noLogins hoch).
   *
   * @param database - DatabaseService-Instanz
   * @param authUser - Der angemeldete Benutzer
   */
  static async registerSignIn({database, authUser}: RegisterSignIn) {
    const users = database.users;
    await users.registerSignIn(authUser.uid);
  }
  /* =====================================================================
  // User anhand der Mailadresse holen
  // ===================================================================== */
  /**
   * Sucht die UID eines Benutzers anhand der E-Mail-Adresse.
   *
   * @param database - DatabaseService-Instanz
   * @param email - E-Mail-Adresse zum Suchen
   * @returns UID des gefundenen Users
   * @throws {FieldValidationError} Wenn kein User mit dieser E-Mail gefunden
   *   wird oder die Person in der letzten Stunde zu viele Adressen gesucht hat
   *   — Nutzer-Hinweise, werden nicht an Sentry gemeldet.
   */
  static getUidByEmail = async ({database, email, eventId}: GetUidByEmail) => {
    const users = database.users;
    const userUid = await users.findByEmail(email, eventId).catch((error) => {
      // Die Datenbank begrenzt die Suchen pro Stunde, damit niemand
      // E-Mail-Adressen durchprobieren kann. Das ist erwartet, kein Fehler.
      if (isEmailLookupRateLimitError(error)) {
        throw new FieldValidationError(TEXT.EMAIL_LOOKUP_RATE_LIMITED);
      }
      throw error;
    });

    if (!userUid) {
      throw new FieldValidationError(TEXT.NO_USER_WITH_THIS_EMAIL);
    }
    return userUid;
  };
  /* =====================================================================
  // Profile holen
  // ===================================================================== */
  /**
   * Lädt einen User anhand seiner UID aus der Datenbank.
   *
   * @param database - DatabaseService-Instanz
   * @param uid - UID des gesuchten Users
   * @returns User-Instanz
   * @throws Error wenn der User nicht gefunden wird
   */
  static getUser = async ({database, uid}: GetUser) => {
    const users = database.users;
    const result = await users.findById(uid);
    if (!result) throw new Error(`User not found: ${uid}`);

    const user = new User();
    user.uid = result.uid;
    user.firstName = result.firstName;
    user.lastName = result.lastName;
    user.email = result.email;
    user.noLogins = result.noLogins;
    user.roles = result.roles;
    return user;
  };
  /* =====================================================================
  // Öffentliches Profil lesen
  // ===================================================================== */
  /**
   * Lädt das öffentliche Profil eines Users.
   *
   * @param database - DatabaseService-Instanz
   * @param uid - UID des gesuchten Users
   * @returns Öffentliches Profil
   */
  static getPublicProfile = async ({database, uid}: GetPublicProfile) => {
    const users = database.users;
    return await users.findPublicProfile(uid);
  };
  /* =====================================================================
  // Profil und Öffentliches Profil lesen
  // ===================================================================== */
  /**
   * Lädt das vollständige Benutzerprofil (privat + öffentlich).
   *
   * @param database - DatabaseService-Instanz
   * @param uid - UID des gesuchten Users
   * @returns Vollständiges Benutzerprofil als UserFullProfile
   */
  static getFullProfile = async ({database, uid}: GetFullProfile) => {
    const users = database.users;
    const fullProfile = await users.findFullProfile(uid);

    const userFullProfile = {
      uid: fullProfile.uid,
      firstName: fullProfile.firstName,
      lastName: fullProfile.lastName,
      email: fullProfile.email,
      noLogins: fullProfile.noLogins,
      roles: fullProfile.roles,
      displayName: fullProfile.displayName,
      memberSince: fullProfile.createdAt ?? new Date(0),
      memberId: fullProfile.memberId,
      motto: fullProfile.motto,
      pictureSrc: fullProfile.pictureSrc,
      newsletterOptOut: fullProfile.newsletterOptOut,
      stats: fullProfile.stats,
    } as UserFullProfile;

    return userFullProfile;
  };
  /* =====================================================================
  // Daten prüfen
  // ===================================================================== */
  /**
   * Prüft ob die Mindestangaben im Benutzerprofil vorhanden sind.
   * Fällt auf firstName zurück, wenn displayName fehlt.
   *
   * @param userProfile - Das zu prüfende Benutzerprofil
   * @throws Error wenn weder displayName noch firstName vorhanden
   */
  static checkUserProfileData(userProfile: UserFullProfile) {
    if (!userProfile.displayName && !userProfile.firstName) {
      throw new Error(TEXT.USER_PROFILE_ERROR_DISPLAYNAME_MISSING);
    }
  }
  /* =====================================================================
  // Profilwerte speichern
  // ===================================================================== */
  // Aber nur diejeinige, die der User auch selbst ändern kann.
  /**
   * Speichert die vom Benutzer änderbaren Profilwerte.
   * Lädt optional ein neues Profilbild hoch.
   *
   * @param database - DatabaseService-Instanz
   * @param userProfile - Das zu speichernde Profil
   * @param authUser - Der angemeldete Benutzer
   * @param localPicture - Optionale Bilddatei zum Hochladen
   */
  static saveFullProfile = async ({
    database,
    userProfile,
    localPicture,
    authUser,
  }: SaveFullProfile) => {
    let pictureSrc = userProfile.pictureSrc;

    if (userProfile.displayName === "") {
      userProfile.displayName = userProfile.firstName;
    }

    // Bild hochladen wenn vorhanden
    if (localPicture instanceof File) {
      if (pictureSrc) {
        // Vorhandenes Bild löschen
        try {
          await User.deletePicture({
            database: database,
            authUser: authUser,
          });
        } catch {
          // Nichts tun - wenn das Bild nicht vorhanden ist, kann es nicht gelöscht werden.
        }
      }

      pictureSrc = await User.uploadPicture({
        database: database,
        file: localPicture,
        authUser: authUser,
      });
    }

    const users = database.users;
    await users.patch({
      id: userProfile.uid,
      fields: {
        first_name: userProfile.firstName,
        last_name: userProfile.lastName,
        display_name: userProfile.displayName,
        motto: userProfile.motto,
        picture_src: pictureSrc ?? "",
        newsletter_opt_out: userProfile.newsletterOptOut,
      },
      authUser: authUser,
    });

  };
  /* =====================================================================
  // Profilbild hochladen
  // ===================================================================== */
  /**
   * Lädt ein Profilbild hoch (Client-seitig skaliert, als JPEG in Supabase Storage).
   *
   * @param database - DatabaseService-Instanz (für Supabase Storage)
   * @param file - Die hochzuladende Bilddatei
   * @param authUser - Der angemeldete Benutzer
   * @returns Öffentliche URL des hochgeladenen Bildes
   */
  static uploadPicture = async ({database, file, authUser}: UploadPicture) => {
    // Client-seitiges Resize auf max. 1200px
    const resizedBlob = await resizeImage(file);

    const storageUsers = database.storage.users;
    const result = await storageUsers.upload(
      `${authUser.uid}.jpg`,
      resizedBlob,
      "image/jpeg",
    );

    return result.publicUrl;
  };
  /* =====================================================================
  // Bild löschen
  // ===================================================================== */
  /**
   * Löscht das Profilbild aus Supabase Storage und leert die DB-Spalte.
   *
   * @param database - DatabaseService-Instanz
   * @param authUser - Der angemeldete Benutzer
   * @throws Error bei Storage- oder DB-Fehler
   */
  static deletePicture = async ({
    database,
    authUser,
  }: DeletePicture) => {
    await database.storage.users.remove(`${authUser.uid}.jpg`);

    const users = database.users;
    await users.patch({
      id: authUser.uid,
      fields: {
        picture_src: "",
      },
      authUser: authUser,
    });

  };
  /* =====================================================================
  // Berechtigungen aktualisieren
  // ===================================================================== */
  /**
   * Aktualisiert die Rollen eines Benutzers.
   *
   * @param database - DatabaseService-Instanz
   * @param userUid - UID des Benutzers
   * @param newRoles - Die neuen Rollen
   * @param authUser - Der angemeldete Admin-Benutzer
   */
  static updateRoles = async ({
    database,
    userUid,
    newRoles,
    authUser,
  }: UpdateRoles) => {
    const users = database.users;
    await users.patch({
      id: userUid,
      fields: {roles: newRoles},
      authUser: authUser,
    });
  };
  /* =====================================================================
  // no_found_bugs hoch- bzw. runterzählen
  // ===================================================================== */
  /**
   * Zählt no_found_bugs eines Benutzers atomar hoch oder runter.
   * Nutzt den Supabase-RPC increment_found_bugs — der DB-Wert unterschreitet nie 0.
   *
   * @param database - DatabaseService-Instanz
   * @param userUid - UID des Benutzers (Firebase UID / PK in users)
   * @param statsValue - +1 (Increment) oder -1 (Decrement)
   * @throws Error bei Datenbankfehler
   */
  static updateStats = async ({database, userUid, statsValue}: UpdateStats) => {
    const repo = database.users;
    await repo.incrementFoundBugs(userUid, statsValue);
  };
}
