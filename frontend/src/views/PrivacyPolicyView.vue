<script setup lang="ts">
import { PRIVACY_POLICY_VERSION } from '@/constants/privacyPolicy'

const providers = [
  {
    name: 'GitHub Pages',
    purpose: '提供前端網站的靜態託管與傳輸。',
    privacy:
      'https://docs.github.com/en/site-policy/privacy-policies/github-general-privacy-statement',
  },
  {
    name: 'Render',
    purpose: '執行 Movune 後端服務並處理網站與 API 請求。',
    privacy: 'https://render.com/privacy',
  },
  {
    name: 'MongoDB Atlas',
    purpose: '儲存 Movune 帳號、會員互動與服務運作所需資料。',
    privacy: 'https://www.mongodb.com/legal/privacy/privacy-policy',
  },
  {
    name: 'Cloudinary',
    purpose: '在會員選擇上傳自訂頭像時，處理、儲存及提供該圖片。',
    privacy: 'https://cloudinary.com/privacy',
  },
  {
    name: 'Google Gmail API',
    purpose: '使用 Movune 專用信箱寄送密碼重設及電子郵件變更驗證信。',
    privacy: 'https://policies.google.com/privacy',
  },
  {
    name: 'TMDB',
    purpose: '提供電影名稱、海報、類型等公開電影資料；這些電影資料本身不是會員個人資料。',
    privacy: 'https://www.themoviedb.org/privacy-policy',
  },
] as const
</script>

<template>
  <article class="page-shell py-12 sm:py-16 lg:py-20" aria-labelledby="privacy-heading">
    <div class="mx-auto max-w-[52rem]">
      <header class="border-b border-border pb-8">
        <p class="text-sm font-semibold tracking-[0.18em] text-accent-caramel uppercase">Movune</p>
        <h1
          id="privacy-heading"
          class="mt-3 font-display text-3xl font-bold tracking-tight text-foreground sm:text-4xl"
        >
          隱私權政策
        </h1>
        <p class="mt-4 text-sm leading-6 text-muted-foreground">
          政策版本：{{ PRIVACY_POLICY_VERSION }}｜生效日期：本頁首次公開發布日（目前尚未發布）
        </p>
      </header>

      <div
        class="privacy-content mt-10 space-y-10 text-[15px] leading-8 text-muted-foreground sm:text-base"
      >
        <section aria-labelledby="privacy-introduction">
          <h2 id="privacy-introduction">一、適用範圍</h2>
          <p>
            本政策說明 Movune
            在提供帳號、電影收藏、會員互動與帳號安全功能時，如何蒐集、處理及利用可識別會員的資料。若你不同意提供註冊與登入所必要的資料，可能無法建立或使用會員帳號；部分選填資料不提供時，僅會影響對應功能。
          </p>
          <p>
            新會員註冊時須明確勾選同意，系統會以伺服器時間記錄同意時間與本頁政策版本；該紀錄僅證明當次註冊所呈現政策的同意，不代表同意未揭露或未來新增的用途。
          </p>
        </section>

        <section aria-labelledby="privacy-data">
          <h2 id="privacy-data">二、我們處理的資料</h2>
          <ul>
            <li>
              <strong>帳號與安全資料：</strong
              >帳號、電子郵件、雜湊後的密碼、角色與權限、登入及更新工作階段的token紀錄。
            </li>
            <li><strong>個人資料：</strong>暱稱、個人簡介、預設或自訂頭像及頭像資產識別碼。</li>
            <li>
              <strong>電影與社群活動：</strong>收藏電影、收藏清單、Movie
              DNA結果、追蹤及封鎖關係、通知與已讀狀態。
            </li>
            <li>
              <strong>會員內容：</strong
              >直接訊息、電影討論內容，以及訊息所屬的對話或討論空間。Movune不宣稱這些訊息具端對端加密。
            </li>
            <li>
              <strong>安全與治理紀錄：</strong
              >檢舉原因與說明；檢舉直接訊息時保存的必要訊息證據；違規處置、案件審查與稽核紀錄。
            </li>
            <li>
              <strong>帳號復原資料：</strong
              >密碼重設及電子郵件變更所需的雜湊驗證token、目標電子郵件與到期時間。
            </li>
            <li>
              <strong>服務紀錄：</strong
              >後端可能記錄請求方法與路徑等必要運作資訊，用於維護、除錯及安全管理。
            </li>
          </ul>
        </section>

        <section aria-labelledby="privacy-purposes">
          <h2 id="privacy-purposes">三、處理目的與方式</h2>
          <p>
            我們在提供會員註冊、登入、個人資料、電影收藏、推薦與Movie
            DNA、會員互動、訊息、通知、檢舉、違規處理、帳號復原及安全維護所必要的範圍內使用上述資料，不會將資料用於與這些目的無合理關聯的用途。
          </p>
        </section>

        <section aria-labelledby="privacy-public">
          <h2 id="privacy-public">四、公開資料與會員互動</h2>
          <p>
            暱稱、頭像、個人簡介及公開電影空間可能顯示給其他已授權存取的會員。收藏是否公開依會員設定及既有可見性規則決定。直接訊息、檢舉內容與違規紀錄不作為一般公開個人資料，但可能由對話參與者或具權限的管理人員在功能與安全處理所需範圍內存取。
          </p>
        </section>

        <section aria-labelledby="privacy-email">
          <h2 id="privacy-email">五、帳號安全與Gmail API</h2>
          <p>
            Movune使用專用信箱 <span class="break-all">movune.app@gmail.com</span>，透過Gmail
            API寄送密碼重設與電子郵件變更驗證等交易型帳號安全郵件。寄送時，收件地址及必要郵件內容會交由Google處理。
          </p>
          <p>
            Gmail API權限只由Movune專用寄件信箱授予，僅請求
            <code>gmail.send</code
            >。一般Movune會員不需要授權自己的Google帳號；Movune不要求讀取Gmail收件匣、郵件、聯絡人或修改信箱內容的權限，也不提供Google登入。
          </p>
          <p>
            Movune使用Google API取得的資料，將遵守
            <a
              href="https://developers.google.com/terms/api-services-user-data-policy"
              target="_blank"
              rel="noreferrer"
              >Google API Services User Data Policy</a
            >，包括其中的Limited Use要求。Google並未因此背書或驗證Movune。
          </p>
        </section>

        <section aria-labelledby="privacy-providers">
          <h2 id="privacy-providers">六、外部服務提供者</h2>
          <p>下列服務僅依各自實際功能處理提供服務所必要的資料：</p>
          <ul>
            <li v-for="provider in providers" :key="provider.name">
              <strong>{{ provider.name }}：</strong>{{ provider.purpose }}
              <a :href="provider.privacy" target="_blank" rel="noreferrer">查看其隱私資訊</a>
            </li>
          </ul>
        </section>

        <section aria-labelledby="privacy-browser">
          <h2 id="privacy-browser">七、瀏覽器與驗證機制</h2>
          <p>
            Movune使用HTTP-only refresh cookie維持登入工作階段；短效access
            token由應用程式在目前頁面執行期間管理並用於已驗證API請求。登入時選擇「記住我」會使refresh
            cookie保留較長時間。瀏覽器或網路基礎設施也可能依正常運作產生必要技術紀錄。
          </p>
        </section>

        <section aria-labelledby="privacy-retention">
          <h2 id="privacy-retention">八、保存與安全</h2>
          <p>
            Movune在提供服務、維護帳號安全、處理爭議及履行適用義務所必要的期間保存資料。密碼以雜湊形式儲存；重設與驗證token以雜湊形式保存並設有30分鐘的應用層到期檢查。系統也採用權限控制與受控服務憑證等措施，但任何網路服務都無法保證絕對安全。
          </p>
          <p>
            現有產品未提供通用的自助帳號刪除或完整資料匯出功能。關閉瀏覽器或登出不代表伺服器端資料會立即刪除。具安全、稽核或爭議處理必要性的紀錄，可能在適用目的仍存在時繼續保存。
          </p>
        </section>

        <section aria-labelledby="privacy-rights">
          <h2 id="privacy-rights">九、個人資料權利與聯絡方式</h2>
          <p>
            依適用法令，你可以就自己的個人資料請求查詢或閱覽、製給複製本、補充或更正、停止蒐集處理或利用，或請求刪除。這些權利不因本政策而被限制；個別請求仍可能受法定保存、安全或其他適用例外影響。
          </p>
          <p>
            請使用你的Movune註冊信箱寄信至
            <a class="break-all" href="mailto:movune.app@gmail.com">movune.app@gmail.com</a
            >。為保護帳號，我們可能先以合理方式確認請求人身分，再處理請求。
          </p>
          <p>
            台灣《個人資料保護法》第8條的告知事項包含蒐集者名稱、目的、資料類別、利用期間／地區／對象／方式、當事人權利與不提供資料的影響。本頁已提供Movune名稱與電子郵件聯絡方式，但專案目前沒有可依法確認的營運者法定姓名、組織登記或地址；正式公開前仍應由營運者完成法律內容審閱，確認是否需補列更完整的蒐集者身分及其他告知事項。
          </p>
        </section>

        <section aria-labelledby="privacy-updates">
          <h2 id="privacy-updates">十、政策更新</h2>
          <p>
            若資料處理方式有重大變更，Movune會更新本頁內容與生效日期；若變更Google
            API資料的存取或使用方式，將依Google政策提供必要揭露並在適用時重新取得同意。
          </p>
        </section>
      </div>
    </div>
  </article>
</template>

<style scoped>
.privacy-content h2 {
  margin-bottom: 0.75rem;
  color: var(--foreground);
  font-size: 1.25rem;
  font-weight: 700;
  line-height: 1.5;
}

.privacy-content p + p {
  margin-top: 0.75rem;
}

.privacy-content ul {
  margin-top: 0.75rem;
  list-style: disc;
  padding-left: 1.5rem;
}

.privacy-content li + li {
  margin-top: 0.5rem;
}

.privacy-content strong {
  color: var(--foreground);
  font-weight: 600;
}

.privacy-content a {
  color: var(--accent-caramel);
  text-decoration: underline;
  text-decoration-thickness: 1px;
  text-underline-offset: 3px;
}

.privacy-content a:hover {
  color: var(--foreground);
}

.privacy-content a:focus-visible {
  border-radius: 0.125rem;
  outline: 2px solid var(--focus-ring);
  outline-offset: 3px;
}

.privacy-content code {
  overflow-wrap: anywhere;
  color: var(--foreground);
  font-size: 0.9em;
}
</style>
