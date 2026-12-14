<script setup lang="ts">
interface RiskTierDetail {
  readonly level: 'high' | 'medium' | 'low';
  readonly title: string;
  readonly standards: string;
  readonly summary: string;
  readonly items: ReadonlyArray<{
    readonly group: string;
    readonly detail: string;
  }>;
}

const riskTiers: readonly RiskTierDetail[] = [
  {
    level: 'high',
    title: 'Risiko Tinggi (Kritis)',
    standards: 'UU PDP Pasal 4 · NIST SP 800-122 High · PCI-DSS v4.0 · OWASP Active Secrets',
    summary:
      'Data yang langsung mengidentifikasi individu secara unik, membuka akses ke sistem/aset keuangan, atau telah tervalidasi secara matematis/kriptografis.',
    items: [
      {
        group: 'Identitas Kependudukan (PII)',
        detail:
          'NIK 16 digit (tervalidasi kode wilayah & tanggal lahir pria/wanita), Nomor Kartu Keluarga (KK), dan Passport MRZ (lolos check-digit ICAO).',
      },
      {
        group: 'Kombinasi NPWP + Identitas',
        detail:
          'NPWP 15/16 digit otomatis naik ke tingkat high apabila muncul bersama NIK atau No. KK dalam gambar/teks yang sama (sesuai prinsip combined fields NIST SP 800-122).',
      },
      {
        group: 'Pembayaran & Aset Keuangan',
        detail:
          'Nomor Kartu Kredit/Debit 13–19 digit yang lolos Luhn checksum (PCI-DSS PAN), kode OTP/PIN kontekstual (PCI-DSS SAD), serta Crypto Seed Phrase BIP-39 (12 atau 24 kata).',
      },
      {
        group: 'Kredensial Developer Terverifikasi',
        detail:
          'API Key dengan prefix resmi (AWS AKIA/ASIA, OpenAI sk-, GitHub ghp_/github_pat_, Google AIza, Stripe sk_live_, Telegram Bot, Midtrans, Xendit), JSON Web Token (JWT), Private Key header, Database URI dengan kredensial, dan header Authorization Bearer/Basic/Token.',
      },
      {
        group: 'Secret Entropi Tinggi (.env & JSON)',
        detail:
          'Variabel .env dengan Shannon entropy >= 3.8 atau nilai secret JSON dengan Shannon entropy >= 3.6.',
      },
      {
        group: 'QR & Barcode Sensitif',
        detail:
          'QR autentikasi 2FA (otpauth:// dan otpauth-migration://), QR login sesi (WhatsApp/Discord/Telegram), serta barcode boarding pass IATA (PDF417/Aztec).',
      },
    ],
  },
  {
    level: 'medium',
    title: 'Risiko Sedang (Moderat)',
    standards: 'NIST SP 800-122 Moderate · OWASP Heuristic Secrets',
    summary:
      'Temuan yang mencurigakan secara konteks atau entropi, namun belum terverifikasi sebagai token aktif atau berdiri sendiri tanpa pengenal PII lain.',
    items: [
      {
        group: 'NPWP Tunggal',
        detail:
          'Nomor Pokok Wajib Pajak 15 digit berformat atau 16 digit dengan konteks pajak yang berdiri sendiri tanpa NIK atau No. KK.',
      },
      {
        group: 'Secret Heuristik Entropi Sedang',
        detail:
          'Variabel .env (PASSWORD=, SECRET=, API_KEY=) dengan entropi 3.0 sampai < 3.8, serta properti JSON sensitif dengan entropi 2.8 sampai < 3.6.',
      },
      {
        group: 'Kandidat Kartu Fisik Non-Luhn',
        detail:
          'Pola 4x4 digit pada foto kartu fisik dengan konteks DEBIT, CREDIT, VISA, MASTERCARD, atau VALID THRU yang gagal Luhn akibat noise atau pantulan cahaya OCR.',
      },
    ],
  },
  {
    level: 'low',
    title: 'Risiko Rendah (Informasi)',
    standards: 'NIST SP 800-122 Low · Custom Policy',
    summary:
      'Disiapkan untuk aturan kustom pengguna atau indikator sensitivitas ringan yang cukup diberi peringatan tanpa memblokir unggahan.',
    items: [
      {
        group: 'Aturan Kustom (Custom Rules)',
        detail:
          'Pola regex internal organisasi/pengguna di masa depan yang sifatnya informasional atau audit ringan.',
      },
    ],
  },
];

const ruleMatrix: ReadonlyArray<{
  readonly category: string;
  readonly name: string;
  readonly validation: string;
  readonly standard: string;
  readonly severity: 'high' | 'medium' | 'low';
}> = [
  {
    category: 'Identitas',
    name: 'NIK (16 digit)',
    validation: 'Kode wilayah + tanggal lahir (pria/wanita)',
    standard: 'UU PDP & NIST High',
    severity: 'high',
  },
  {
    category: 'Identitas',
    name: 'No. KK & Passport MRZ',
    validation: 'Konteks KK / check-digit ICAO TD3',
    standard: 'UU PDP & NIST High',
    severity: 'high',
  },
  {
    category: 'Identitas',
    name: 'NPWP (15/16 digit)',
    validation: 'Format NPWP / konteks DJP',
    standard: 'NIST Moderate (High jika +NIK)',
    severity: 'medium',
  },
  {
    category: 'Finansial',
    name: 'Kartu Kredit/Debit',
    validation: 'Algoritma Luhn (13–19 digit)',
    standard: 'PCI-DSS v4.0 PAN',
    severity: 'high',
  },
  {
    category: 'Finansial',
    name: 'OTP / PIN & BIP-39 Seed',
    validation: 'Konteks verifikasi / wordlist BIP-39',
    standard: 'PCI-DSS SAD & OWASP',
    severity: 'high',
  },
  {
    category: 'Kredensial',
    name: 'Prefixed Key, JWT, Bearer, DB URI',
    validation: 'Prefix vendor / struktur token + entropi',
    standard: 'OWASP Active Secrets',
    severity: 'high',
  },
  {
    category: 'Kredensial',
    name: 'Secret .env & JSON (entropi sedang)',
    validation: 'Nama kunci + Shannon entropy 2.8–3.79',
    standard: 'OWASP Heuristic',
    severity: 'medium',
  },
  {
    category: 'QR / Barcode',
    name: 'otpauth://, Session QR, Boarding Pass',
    validation: 'Skema URI 2FA / pola sesi / IATA BCBP',
    standard: 'OWASP & Privasi Sesi',
    severity: 'high',
  },
];
</script>

<template>
  <div class="space-y-8">
    <header class="border-b border-rule pb-4">
      <h2 class="font-display text-xl font-semibold text-ink">
        Panduan Tingkat Risiko Deteksi
      </h2>
      <p class="mt-1 text-sm text-ink-2">
        Penjelasan rinci pengelompokan risiko pada Sensorin berdasarkan standar UU PDP (UU No. 27/2022), NIST SP 800-122, PCI-DSS v4.0, dan OWASP Secrets Management.
      </p>
    </header>

    <!-- Detailed Tier Breakdown -->
    <section class="space-y-4">
      <div
        v-for="tier in riskTiers"
        :key="tier.level"
        class="rounded-input border border-rule bg-paper p-5"
      >
        <div class="flex flex-wrap items-center justify-between gap-2 border-b border-rule pb-3">
          <div class="flex items-center gap-2.5">
            <span
              class="rounded-input border px-2.5 py-0.5 font-mono text-xs font-medium"
              :class="
                tier.level === 'high'
                  ? 'border-danger/30 bg-danger-wash text-danger'
                  : tier.level === 'medium'
                    ? 'border-warning/40 bg-warning-wash text-warning'
                    : 'border-rule-2 bg-paper-2 text-muted'
              "
            >
              {{ tier.level }}
            </span>
            <h3 class="font-display text-base font-semibold text-ink">
              {{ tier.title }}
            </h3>
          </div>
          <span class="font-mono text-xs text-muted">
            {{ tier.standards }}
          </span>
        </div>

        <p class="mt-3 text-sm leading-relaxed text-ink-2">
          {{ tier.summary }}
        </p>

        <ul class="mt-3.5 space-y-2.5 border-t border-rule pt-3.5">
          <li
            v-for="item in tier.items"
            :key="item.group"
            class="flex items-start gap-2.5 text-sm"
          >
            <svg
              class="mt-1 h-3.5 w-3.5 shrink-0"
              :class="
                tier.level === 'high'
                  ? 'text-danger'
                  : tier.level === 'medium'
                    ? 'text-warning'
                    : 'text-muted'
              "
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              stroke-width="2.25"
              aria-hidden="true"
            >
              <circle cx="12" cy="12" r="4" />
            </svg>
            <div class="min-w-0">
              <span class="font-display font-medium text-ink">
                {{ item.group }}:
              </span>
              <span class="text-ink-2">
                {{ item.detail }}
              </span>
            </div>
          </li>
        </ul>
      </div>
    </section>

    <!-- Rule Reference Table -->
    <section class="space-y-3 border-t border-rule pt-6">
      <h3 class="font-display text-lg font-medium text-ink">
        Matriks acuan per kategori temuan
      </h3>
      <div class="overflow-x-auto rounded-input border border-rule">
        <table class="w-full border-collapse text-left text-sm">
          <thead>
            <tr class="border-b border-rule bg-paper-2 text-muted">
              <th class="px-4 py-2.5 font-display text-xs font-medium">Kategori</th>
              <th class="px-4 py-2.5 font-display text-xs font-medium">Jenis Temuan</th>
              <th class="px-4 py-2.5 font-display text-xs font-medium">Metode Validasi</th>
              <th class="px-4 py-2.5 font-display text-xs font-medium">Standar Acuan</th>
              <th class="px-4 py-2.5 font-display text-xs font-medium">Risiko</th>
            </tr>
          </thead>
          <tbody class="divide-y divide-rule">
            <tr v-for="row in ruleMatrix" :key="row.name" class="hover:bg-paper-2">
              <td class="whitespace-nowrap px-4 py-2.5 text-xs text-muted">
                {{ row.category }}
              </td>
              <td class="px-4 py-2.5 font-medium text-ink">
                {{ row.name }}
              </td>
              <td class="px-4 py-2.5 text-xs text-ink-2">
                {{ row.validation }}
              </td>
              <td class="whitespace-nowrap px-4 py-2.5 font-mono text-xs text-ink-2">
                {{ row.standard }}
              </td>
              <td class="whitespace-nowrap px-4 py-2.5">
                <span
                  class="rounded-input border px-2 py-0.5 font-mono text-xs font-medium"
                  :class="
                    row.severity === 'high'
                      ? 'border-danger/30 bg-danger-wash text-danger'
                      : row.severity === 'medium'
                        ? 'border-warning/40 bg-warning-wash text-warning'
                        : 'border-rule-2 bg-paper-2 text-muted'
                  "
                >
                  {{ row.severity }}
                </span>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </section>
  </div>
</template>
