
const CONFIG = {
  webhookURL: "",
  videoPauseTime: 6, // seconds
  titleAnimation: {
    fullTitle: "Westside Testserver",
    typeSpeed: 200,
    pauseTime: 200
  }
};

const Utils = {
  // Show status message with styling
  showStatus: (element, message, type = 'info') => {
    element.textContent = message;
    element.style.color = type === 'success' ? 'lime' : 
                         type === 'error' ? 'red' : 
                         type === 'warning' ? 'orange' : '#e0f0ff';
    element.style.display = 'block';
  },

  // Validate word count in text
  validateWordCount: (text, minWords) => {
    return text.trim().split(/\s+/).filter(word => word.length > 0).length >= minWords;
  },

  // Sanitize input to prevent XSS
  sanitizeInput: (input) => {
    return input.replace(/[<>]/g, '');
  },

  // Show loading state
  setLoadingState: (button, isLoading) => {
    if (isLoading) {
      button.disabled = true;
      button.innerHTML = '<span>⏳ Versturen...</span>';
    } else {
      button.disabled = false;
      button.innerHTML = '<span></span>Solliciteer';
    }
  },

  // Check if text fits in Discord embed field (max 1024 characters)
  fitsInEmbedField: (text, maxLength = 1000) => {
    return text.length <= maxLength;
  },

  // Check if any field is too long for embed
  shouldUseTextOnly: (formData) => {
    const maxLength = 1000;
    return !Utils.fitsInEmbedField(formData.motivation, maxLength) ||
           !Utils.fitsInEmbedField(formData.experience, maxLength) ||
           !Utils.fitsInEmbedField(formData.why, maxLength);
  }
};

// Menu Management
class MenuManager {
  constructor() {
    this.menuBtn = document.querySelector(".menu-btn");
    this.menu = document.getElementById("slidermenu");
    this.init();
  }

  init() {
    if (this.menuBtn && this.menu) {
      this.menuBtn.addEventListener("click", () => this.toggle());
      
      // Close menu when clicking outside
      document.addEventListener("click", (e) => {
        if (!this.menu.contains(e.target) && !this.menuBtn.contains(e.target) && this.menu.classList.contains("open")) {
          this.close();
        }
      });

      // Close menu on escape key
      document.addEventListener("keydown", (e) => {
        if (e.key === "Escape" && this.menu.classList.contains("open")) {
          this.close();
        }
      });
    }
  }

  toggle() {
    this.menu.classList.toggle("open");
  }

  close() {
    this.menu.classList.remove("open");
  }
}

// Cookie Management
class CookieManager {
  constructor() {
    this.popup = document.getElementById("cookiePopup");
    this.acceptBtn = document.getElementById("acceptCookies");
    this.rejectBtn = document.getElementById("rejectCookies");
    this.init();
  }

  init() {
    if (this.popup && !localStorage.getItem("cookiesAccepted")) {
      this.popup.style.display = "block";
    }

    if (this.acceptBtn) {
      this.acceptBtn.addEventListener("click", () => this.accept());
    }

    if (this.rejectBtn) {
      this.rejectBtn.addEventListener("click", () => this.reject());
    }
  }

  accept() {
    this.popup.style.display = "none";
    localStorage.setItem("cookiesAccepted", "true");
  }

  reject() {
    this.popup.style.display = "none";
  }
}

// Video Management
class VideoManager {
  constructor() {
    this.video = document.getElementById("background-video");
    this.paused = false;
    this.init();
  }

  init() {
    if (this.video) {
      this.video.addEventListener("timeupdate", () => this.handleTimeUpdate());
    }
  }

  handleTimeUpdate() {
    if (!this.paused && this.video.currentTime >= CONFIG.videoPauseTime) {
      this.video.pause();
      this.paused = true;
    }
  }
}

// Sollicitatie Form Management
class SollicitatieForm {
  constructor() {
    this.form = document.getElementById("sollicitatieForm");
    this.statusElement = document.getElementById("formStatus");
    this.submitButton = this.form?.querySelector("button[type='submit']");
    this.init();
  }

  init() {
    if (this.form) {
      this.form.addEventListener("submit", (e) => this.handleSubmit(e));
      this.addRealTimeValidation();
    }
  }

  addRealTimeValidation() {
    const motivationField = document.getElementById("motivation");
    const experienceField = document.getElementById("experience");
    const whyField = document.getElementById("why");
    
    if (motivationField) {
      motivationField.addEventListener("input", () => this.validateMotivation());
    }
    
    if (experienceField) {
      experienceField.addEventListener("input", () => this.updateFormatIndicator());
    }
    
    if (whyField) {
      whyField.addEventListener("input", () => this.updateFormatIndicator());
    }
  }

  updateFormatIndicator() {
    const formData = this.collectFormData();
    const statusElement = document.getElementById("formStatus");
    
    if (Utils.shouldUseTextOnly(formData)) {
      Utils.showStatus(statusElement, "📄 Je tekst is uitgebreid - wordt verstuurd als tekstdocument voor volledige weergave", 'info');
    } else {
      statusElement.style.display = 'none';
    }
  }

  validateMotivation() {
    const motivation = document.getElementById("motivation").value;
    const wordCount = motivation.trim().split(/\s+/).filter(word => word.length > 0).length;
    const statusElement = document.getElementById("formStatus");
    const wordCountElement = document.getElementById("wordCount");
    
    // Update word count display
    if (wordCountElement) {
      wordCountElement.textContent = `${wordCount}/100 woorden`;
      wordCountElement.className = wordCount < 100 ? 'word-count warning' : 'word-count success';
    }
    
    if (wordCount < 100 && wordCount > 0) {
      Utils.showStatus(statusElement, `📝 ${wordCount}/100 woorden (minimaal 100 woorden vereist)`, 'warning');
    } else if (wordCount >= 100) {
      Utils.showStatus(statusElement, `✅ ${wordCount} woorden - voldoende!`, 'success');
    } else {
      this.updateFormatIndicator();
    }
  }

  async handleSubmit(e) {
    e.preventDefault();
    
    if (!this.validateForm()) {
      return;
    }

    Utils.setLoadingState(this.submitButton, true);
    Utils.showStatus(this.statusElement, "⏳ Sollicitatie wordt verstuurd...", 'info');

    try {
      const formData = this.collectFormData();
      
      // Smart sending: choose format based on content length
      await this.sendSollicitatieSmart(formData);
      
      Utils.showStatus(this.statusElement, "✅ Sollicitatie succesvol verstuurd! Je hoort binnenkort van ons.", 'success');
      this.form.reset();
      this.statusElement.style.display = 'none';
      
      // Scroll to top to show success message
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (error) {
      console.error("Sollicitatie error:", error);
      Utils.showStatus(this.statusElement, "❌ Er ging iets mis bij het versturen. Probeer het opnieuw.", 'error');
    } finally {
      Utils.setLoadingState(this.submitButton, false);
    }
  }

  async sendSollicitatieSmart(formData) {
    // Check if we should use text-only format
    if (Utils.shouldUseTextOnly(formData)) {
      // Send only text document for long content
      const textPayload = this.createDiscordTextPayload(formData);
      
      const response = await fetch(CONFIG.webhookURL, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(textPayload)
      });

      if (!response.ok) {
        throw new Error(`Text document failed: HTTP ${response.status}`);
      }
    } else {
      // Send both embed and text document for shorter content
      await this.sendSollicitatie(formData);
    }
  }

  async sendSollicitatie(formData) {
    // Create both embed and text document payloads
    const embedPayload = this.createDiscordEmbedPayload(formData);
    const textPayload = this.createDiscordTextPayload(formData);
    
    // Send embed first
    const embedResponse = await fetch(CONFIG.webhookURL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(embedPayload)
    });

    if (!embedResponse.ok) {
      throw new Error(`Embed failed: HTTP ${embedResponse.status}`);
    }

    // Send text document second
    const textResponse = await fetch(CONFIG.webhookURL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(textPayload)
    });

    if (!textResponse.ok) {
      throw new Error(`Text document failed: HTTP ${textResponse.status}`);
    }
  }

  createDiscordEmbedPayload(formData) {
    const wordCount = formData.motivation.trim().split(/\s+/).filter(word => word.length > 0).length;
    
    return {
      username: "55 Services Sollicitatie",
      avatar_url: window.location.origin + "/logo.png",
      embeds: [{
        title: "📝 Nieuwe Sollicitatie - Embed",
        color: 16753920,
        thumbnail: { url: window.location.origin + "/logo.png" },
        fields: [
          { name: "👤 Naam", value: formData.name || "Niet opgegeven", inline: true },
          { name: " Contact", value: formData.contact || "Geen contact gegeven", inline: true },
          { name: "🎂 Leeftijd", value: formData.age || "Niet opgegeven", inline: true },
          { name: " Motivatie", value: `${formData.motivation}\n\n*(${wordCount} woorden)*`, inline: false },
          { name: "💼 Ervaring", value: formData.experience || "Geen ervaring opgegeven", inline: false },
          { name: "❓ Waarom jij?", value: formData.why || "Geen reden opgegeven", inline: false }
        ],
        footer: {
          text: "Powered by 55 Services - Embed Format",
          icon_url: window.location.origin + "/logo.png"
        },
        timestamp: new Date()
      }]
    };
  }

  createDiscordTextPayload(formData) {
    const wordCount = formData.motivation.trim().split(/\s+/).filter(word => word.length > 0).length;
    const timestamp = new Date().toLocaleString('nl-NL', {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });

    // Create a formatted text document
    const textDocument = `📝 SOLICITATIE - 55 SERVICES
═══════════════════════════════════════════════════════════════

📅 Datum: ${timestamp}
👤 Naam: ${formData.name || "Niet opgegeven"}
 Leeftijd: ${formData.age || "Niet opgegeven"}
💬 Contact: ${formData.contact || "Geen contact gegeven"}

📌 MOTIVATIE (${wordCount} woorden):
───────────────────────────────────────────────────────────────
${formData.motivation || "Geen motivatie opgegeven"}

💼 ERVARING:
───────────────────────────────────────────────────────────────
${formData.experience || "Geen ervaring opgegeven"}

❓ WAAROM MOETEN WE JOU KIEZEN?
───────────────────────────────────────────────────────────────
${formData.why || "Geen reden opgegeven"}

═══════════════════════════════════════════════════════════════
🤖 Verstuurd via 55 Services Website
📧 Powered by 55 Services`;

    return {
      username: "55 Services Sollicitatie",
      avatar_url: window.location.origin + "/logo.png",
      content: `\`\`\`\n${textDocument}\n\`\`\``
    };
  }

  validateForm() {
    const name = document.getElementById("name").value.trim();
    const age = document.getElementById("age").value;
    const contact = document.getElementById("contact").value.trim();
    const motivation = document.getElementById("motivation").value.trim();
    const why = document.getElementById("why").value.trim();

    // Clear previous status
    this.statusElement.style.display = 'none';

    if (!name) {
      Utils.showStatus(this.statusElement, "❌ Naam is verplicht!", 'error');
      return false;
    }

    if (!age || age < 12 || age > 100) {
      Utils.showStatus(this.statusElement, "❌ Voer een geldige leeftijd in (12-100 jaar)!", 'error');
      return false;
    }

    if (!contact) {
      Utils.showStatus(this.statusElement, "❌ Contact informatie is verplicht!", 'error');
      return false;
    }

    if (!Utils.validateWordCount(motivation, 100)) {
      Utils.showStatus(this.statusElement, "❌ Motivatie moet minimaal 100 woorden bevatten!", 'error');
      return false;
    }

    if (!why) {
      Utils.showStatus(this.statusElement, "❌ 'Waarom moeten we jou kiezen?' is verplicht!", 'error');
      return false;
    }

    return true;
  }

  collectFormData() {
    return {
      name: Utils.sanitizeInput(document.getElementById("name").value.trim()),
      age: document.getElementById("age").value,
      contact: Utils.sanitizeInput(document.getElementById("contact").value.trim()),
      motivation: Utils.sanitizeInput(document.getElementById("motivation").value.trim()),
      experience: Utils.sanitizeInput(document.getElementById("experience").value.trim()),
      why: Utils.sanitizeInput(document.getElementById("why").value.trim())
    };
  }
}

// Title Animation
class TitleAnimator {
  constructor() {
    this.titleIndex = 0;
    this.init();
  }

  init() {
    this.animate();
  }

  animate() {
    if (this.titleIndex <= CONFIG.titleAnimation.fullTitle.length) {
      document.title = CONFIG.titleAnimation.fullTitle.substring(0, this.titleIndex++);
      setTimeout(() => this.animate(), CONFIG.titleAnimation.typeSpeed);
    } else {
      this.titleIndex = 0;
      setTimeout(() => this.animate(), CONFIG.titleAnimation.pauseTime);
    }
  }
}

// Main Application
class App {
  constructor() {
    this.init();
  }

  init() {
    // Initialize all components
    new MenuManager();
    new CookieManager();
    new VideoManager();
    new SollicitatieForm();
    new TitleAnimator();
    
    // Add global error handling
    window.addEventListener('error', (e) => {
      console.error('Global error:', e.error);
    });
    
    // Add unhandled promise rejection handling
    window.addEventListener('unhandledrejection', (e) => {
      console.error('Unhandled promise rejection:', e.reason);
    });
  }
}

// Initialize the application when DOM is ready
document.addEventListener("DOMContentLoaded", () => {
  new App();
});
