/**
 * Prosty system przechowywania danych oparty na plikach JSON.
 * Używany do zapisywania ostrzeżeń (warns), kar, sticky messages itp.
 * W produkcji zalecane jest użycie bazy danych (MongoDB, PostgreSQL itp.).
 */

const fs = require('fs');
const path = require('path');

// Dane moderation trzymamy we wspólnym folderze data/ projektu
const DATA_DIR = path.join(process.cwd(), 'data');

// Upewnij się, że katalog data istnieje
if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
}

class Database {
    constructor(filename) {
        this.filePath = path.join(DATA_DIR, filename);
        this.data = {};
        this._load();
    }

    _load() {
        try {
            if (fs.existsSync(this.filePath)) {
                const raw = fs.readFileSync(this.filePath, 'utf8');
                this.data = JSON.parse(raw);
            }
        } catch (err) {
            console.error(`[Database] Błąd wczytywania ${this.filePath}:`, err.message);
            this.data = {};
        }
    }

    _save() {
        try {
            fs.writeFileSync(this.filePath, JSON.stringify(this.data, null, 2), 'utf8');
        } catch (err) {
            console.error(`[Database] Błąd zapisywania ${this.filePath}:`, err.message);
        }
    }

    get(key) {
        return this.data[key] ?? null;
    }

    set(key, value) {
        this.data[key] = value;
        this._save();
    }

    delete(key) {
        delete this.data[key];
        this._save();
    }

    has(key) {
        return key in this.data;
    }

    keys() {
        return Object.keys(this.data);
    }

    values() {
        return Object.values(this.data);
    }

    entries() {
        return Object.entries(this.data);
    }

    getAll() {
        return { ...this.data };
    }

    /**
     * Dodaje wartość do tablicy przechowywanej pod danym kluczem
     */
    push(key, value) {
        if (!Array.isArray(this.data[key])) {
            this.data[key] = [];
        }
        this.data[key].push(value);
        this._save();
    }

    /**
     * Aktualizuje zagnieżdżoną wartość (np. data[guildId][userId])
     */
    nestedGet(guildId, userId) {
        if (!this.data[guildId]) return null;
        return this.data[guildId][userId] ?? null;
    }

    nestedSet(guildId, userId, value) {
        if (!this.data[guildId]) {
            this.data[guildId] = {};
        }
        this.data[guildId][userId] = value;
        this._save();
    }

    nestedDelete(guildId, userId) {
        if (this.data[guildId]) {
            delete this.data[guildId][userId];
            this._save();
        }
    }

    nestedGetAll(guildId) {
        return this.data[guildId] ?? {};
    }
}

module.exports = Database;
