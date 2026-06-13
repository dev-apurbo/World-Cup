// Timezone offsets for the 16 stadiums
const STADIUM_OFFSETS = {
  "1": -6,  // Estadio Azteca (Mexico City, Mexico)
  "2": -6,  // Estadio Akron (Guadalajara, Mexico)
  "3": -6,  // Estadio BBVA (Monterrey, Mexico)
  "4": -5,  // AT&T Stadium (Dallas, USA)
  "5": -5,  // NRG Stadium (Houston, USA)
  "6": -5,  // GEHA Field at Arrowhead (Kansas City, USA)
  "7": -4,  // Mercedes-Benz Stadium (Atlanta, USA)
  "8": -4,  // Hard Rock Stadium (Miami, USA)
  "9": -4,  // Gillette Stadium (Boston, USA)
  "10": -4, // Lincoln Financial Field (Philadelphia, USA)
  "11": -4, // MetLife Stadium (NY/NJ, USA)
  "12": -4, // BMO Field (Toronto, Canada)
  "13": -7, // BC Place (Vancouver, Canada)
  "14": -7, // Lumen Field (Seattle, USA)
  "15": -7, // Levi's Stadium (San Francisco Bay Area, USA)
  "16": -7  // SoFi Stadium (Los Angeles, USA)
};

// State management
let currentTimezone = 'BST'; // 'BST' or 'Local'
let activeFilterStatus = 'all'; // 'all', 'upcoming', 'live', 'finished'
let activeFilterGroup = 'all'; // 'all', 'A'-'L', 'knockout'
let searchQuery = '';

// Initialize app when DOM is fully loaded
document.addEventListener('DOMContentLoaded', () => {
  initTimezoneToggle();
  initFilters();
  initSearch();
  
  // Parse match dates and enrich games with BST/Local Dates
  enrichGamesData();
  
  // Initial renders
  renderMatches();
  
  // Start dynamic widgets
  startLiveClock();
  startNextMatchCountdown();
  
  // Auto-refresh match rendering if countdown updates
  setInterval(startNextMatchCountdown, 1000);
});

// Timezone Toggle
function initTimezoneToggle() {
  const tzButtons = document.querySelectorAll('.tz-btn');
  tzButtons.forEach(btn => {
    btn.addEventListener('click', () => {
      tzButtons.forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      currentTimezone = btn.dataset.tz;
      
      // Re-render time-dependent components
      renderMatches();
    });
  });
}

// Interactive Filters
function initFilters() {
  const filterBtns = document.querySelectorAll('.filter-btn');
  filterBtns.forEach(btn => {
    btn.addEventListener('click', () => {
      filterBtns.forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      activeFilterStatus = btn.dataset.filter;
      renderMatches();
    });
  });
  
  const groupSelect = document.getElementById('group-select');
  groupSelect.addEventListener('change', (e) => {
    activeFilterGroup = e.target.value;
    renderMatches();
  });
}

// Search function
function initSearch() {
  const searchInput = document.getElementById('match-search');
  searchInput.addEventListener('input', (e) => {
    searchQuery = e.target.value.toLowerCase().trim();
    renderMatches();
  });
}

// Helper to convert Local Date string from API to JavaScript Date objects
function enrichGamesData() {
  GAMES_DATA.forEach(game => {
    // local_date format is "MM/DD/YYYY HH:MM"
    const parts = game.local_date.match(/(\d+)\/(\d+)\/(\d+)\s+(\d+):(\d+)/);
    if (parts) {
      const month = parseInt(parts[1], 10) - 1;
      const day = parseInt(parts[2], 10);
      const year = parseInt(parts[3], 10);
      const hour = parseInt(parts[4], 10);
      const minute = parseInt(parts[5], 10);
      
      const offset = STADIUM_OFFSETS[game.stadium_id] || 0;
      
      // Match local time represented as UTC (adjust for offset)
      // e.g. 13:00 CDT (offset -5) -> UTC time is 18:00 UTC
      const dateUtc = new Date(Date.UTC(year, month, day, hour - offset, minute));
      game.dateUtc = dateUtc;
      
      // BST is UTC + 6
      const dateBst = new Date(dateUtc.getTime() + (6 * 60 * 60 * 1000));
      game.dateBst = dateBst;
    }
    
    // Attach flag URLs to games
    const team1 = getTeamById(game.home_team_id);
    const team2 = getTeamById(game.away_team_id);
    game.home_team_flag = team1 ? team1.flag : null;
    game.away_team_flag = team2 ? team2.flag : null;
    
    // Add display names
    game.home_name = team1 ? team1.name_en : game.home_team_label || 'TBD';
    game.away_name = team2 ? team2.name_en : game.away_team_label || 'TBD';
  });
}

// Helper: Get Team details by ID
function getTeamById(teamId) {
  return TEAMS_DATA.find(t => t.id === teamId);
}

// Helper: Get Stadium details by ID
function getStadiumById(stadiumId) {
  return STADIUMS_DATA.find(s => s.id === stadiumId);
}

// Format Date output
function formatMatchTime(game) {
  if (currentTimezone === 'BST') {
    // Format BST date e.g. "14 Jun 2026, 01:00 AM"
    const d = game.dateBst;
    if (!d) return game.local_date;
    const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    const month = months[d.getUTCMonth()];
    const day = d.getUTCDate();
    let hours = d.getUTCHours();
    const minutes = d.getUTCMinutes().toString().padStart(2, '0');
    const ampm = hours >= 12 ? 'PM' : 'AM';
    hours = hours % 12;
    hours = hours ? hours : 12; // the hour '0' should be '12'
    return `${day} ${month} 2026, ${hours}:${minutes} ${ampm} BST`;
  } else {
    // Format local stadium date e.g. "13 Jun 2026, 12:00 PM (San Francisco)"
    const stadium = getStadiumById(game.stadium_id);
    const city = stadium ? stadium.city_en.split(' (')[0] : 'Local';
    const localStr = game.local_date; // "06/13/2026 12:00"
    const parts = localStr.match(/(\d+)\/(\d+)\/(\d+)\s+(\d+):(\d+)/);
    if (!parts) return localStr;
    
    const day = parseInt(parts[2], 10);
    const monthIndex = parseInt(parts[1], 10) - 1;
    const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    const month = months[monthIndex];
    
    let hours = parseInt(parts[4], 10);
    const minutes = parts[5];
    const ampm = hours >= 12 ? 'PM' : 'AM';
    hours = hours % 12;
    hours = hours ? hours : 12;
    
    return `${day} ${month} 2026, ${hours}:${minutes} ${ampm} (${city})`;
  }
}

// Render Matches Schedule
function renderMatches() {
  const container = document.getElementById('matches-container');
  container.innerHTML = '';
  
  // Filter matches
  const filteredGames = GAMES_DATA.filter(game => {
    // Search query filter
    const searchMatch = searchQuery === '' || 
      game.home_name.toLowerCase().includes(searchQuery) ||
      game.away_name.toLowerCase().includes(searchQuery) ||
      (game.group && game.group.toLowerCase().includes(searchQuery)) ||
      (game.round && game.round.toLowerCase().includes(searchQuery));
      
    if (!searchMatch) return false;
    
    // Group filter
    if (activeFilterGroup !== 'all') {
      if (activeFilterGroup === 'knockout') {
        if (game.type === 'group') return false;
      } else {
        if (game.group !== `Group ${activeFilterGroup}`) return false;
      }
    }
    
    // Status filter
    if (activeFilterStatus !== 'all') {
      if (activeFilterStatus === 'finished' && game.finished !== 'TRUE') return false;
      if (activeFilterStatus === 'upcoming' && (game.finished === 'TRUE' || game.time_elapsed === 'live')) return false;
      if (activeFilterStatus === 'live' && game.time_elapsed !== 'live') return false;
    }
    
    return true;
  });
  
  if (filteredGames.length === 0) {
    container.innerHTML = `
      <div style="grid-column: 1/-1; text-align: center; padding: 40px; color: var(--text-muted);">
        <i class="lucide-frown" style="font-size: 32px; margin-bottom: 12px; display: block;"></i>
        No matches match the active search or filters.
      </div>
    `;
    return;
  }
  
  filteredGames.forEach(game => {
    const card = document.createElement('div');
    card.className = `match-card ${game.time_elapsed === 'live' ? 'live-match' : ''}`;
    
    const stadium = getStadiumById(game.stadium_id);
    const venueName = stadium ? `${stadium.name_en}, ${stadium.city_en}` : 'World Cup Arena';
    
    // Build scorers
    let scorersHtml = '';
    if (game.finished === 'TRUE' || game.time_elapsed === 'live') {
      const homeScorers = parseScorers(game.home_scorers);
      const awayScorers = parseScorers(game.away_scorers);
      
      if (homeScorers.length > 0 || awayScorers.length > 0) {
        scorersHtml = `<div class="match-scorers">`;
        if (homeScorers.length > 0) {
          scorersHtml += `
            <div class="match-scorers-row">
              <span class="match-scorers-icon">⚽</span>
              <span><strong>${game.home_name}:</strong> ${homeScorers.join(', ')}</span>
            </div>
          `;
        }
        if (awayScorers.length > 0) {
          scorersHtml += `
            <div class="match-scorers-row">
              <span class="match-scorers-icon">⚽</span>
              <span><strong>${game.away_name}:</strong> ${awayScorers.join(', ')}</span>
            </div>
          `;
        }
        scorersHtml += `</div>`;
      }
    }
    
    // Set scores
    const homeScore = game.home_score !== "null" ? game.home_score : '-';
    const awayScore = game.away_score !== "null" ? game.away_score : '-';
    
    // Badges & statuses
    let statusClass = 'upcoming';
    let statusText = 'Upcoming';
    if (game.finished === 'TRUE') {
      statusClass = 'finished';
      statusText = 'FT';
    } else if (game.time_elapsed === 'live') {
      statusClass = 'live';
      statusText = 'LIVE';
    }
    
    const flagHomeHtml = game.home_team_flag ? `<img class="team-flag" src="${game.home_team_flag}" alt="${game.home_name}">` : '';
    const flagAwayHtml = game.away_team_flag ? `<img class="team-flag" src="${game.away_team_flag}" alt="${game.away_name}">` : '';
    
    card.innerHTML = `
      <div class="match-header">
        <div class="match-info-left">
          <span class="match-group-badge">${game.group || game.round || 'Knockout'}</span>
          <span>Match #${game.id}</span>
        </div>
        <div class="match-venue" title="${venueName}">${venueName}</div>
      </div>
      <div class="match-body">
        <div class="team-row">
          <div class="team-details">
            ${flagHomeHtml}
            <span class="team-name">${game.home_name}</span>
          </div>
          <span class="team-score">${homeScore}</span>
        </div>
        <div class="team-row">
          <div class="team-details">
            ${flagAwayHtml}
            <span class="team-name">${game.away_name}</span>
          </div>
          <span class="team-score">${awayScore}</span>
        </div>
        ${scorersHtml}
      </div>
      <div class="match-footer">
        <div class="match-time-block">
          <span class="time-primary">${formatMatchTime(game)}</span>
        </div>
        <span class="match-status-badge ${statusClass}">${statusText}</span>
      </div>
    `;
    
    container.appendChild(card);
  });
}

// Helper: Parse scorers list from database string
function parseScorers(scorersStr) {
  if (!scorersStr || scorersStr === "null") return [];
  try {
    // If it's a JSON array representation
    if (scorersStr.startsWith('[') || scorersStr.startsWith('{')) {
      // Fix curly brace arrays or weird quotes from API
      let cleanStr = scorersStr.replace(/[{“]/g, '[').replace(/[}”]/g, ']');
      cleanStr = cleanStr.replace(/\\"/g, '"');
      const parsed = JSON.parse(cleanStr);
      return Array.isArray(parsed) ? parsed : [];
    }
  } catch (e) {
    // Return split array on commas if basic string fallback
    return scorersStr.replace(/["'{}]/g, '').split(',').map(s => s.trim()).filter(Boolean);
  }
  return [];
}

// Widget 1: Live clock in Bangladesh Time
function startLiveClock() {
  const clockContainer = document.getElementById('live-clock');
  if (!clockContainer) return;
  
  function updateClock() {
    const d = new Date();
    // Convert current user local time to BST (+06:00)
    const options = {
      timeZone: 'Asia/Dhaka',
      hour12: true,
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit'
    };
    const bstClockStr = d.toLocaleTimeString('en-US', options);
    
    const dateOptions = {
      timeZone: 'Asia/Dhaka',
      weekday: 'short',
      day: 'numeric',
      month: 'short',
      year: 'numeric'
    };
    const bstDateStr = d.toLocaleDateString('en-US', dateOptions);
    
    clockContainer.innerHTML = `
      <div style="font-size: 13px; color: var(--text-secondary); text-align: right;">
        <strong>Bangladesh Standard Time</strong>
      </div>
      <div style="font-size: 16px; font-weight: 700; color: var(--accent-blue); text-align: right;">
        ${bstDateStr} • ${bstClockStr}
      </div>
    `;
  }
  
  updateClock();
  setInterval(updateClock, 1000);
}

// Widget 2: Countdown to the next match
function startNextMatchCountdown() {
  const countdownTimer = document.getElementById('countdown-timer');
  const countdownLabel = document.getElementById('countdown-label');
  if (!countdownTimer) return;
  
  // Find any active live matches first
  const liveMatches = GAMES_DATA.filter(g => g.time_elapsed === 'live');
  if (liveMatches.length > 0) {
    countdownLabel.innerHTML = 'Currently Ongoing';
    countdownTimer.innerHTML = `<span class="live-indicator"><span class="live-dot"></span>${liveMatches.length} Live Match${liveMatches.length > 1 ? 'es' : ''}</span>`;
    return;
  }
  
  // Find the next upcoming match (where finished is FALSE and dateUtc is in the future)
  const now = new Date();
  
  const upcomingMatches = GAMES_DATA
    .filter(g => g.finished !== 'TRUE' && g.dateUtc && g.dateUtc > now)
    .sort((a, b) => a.dateUtc - b.dateUtc);
    
  if (upcomingMatches.length === 0) {
    countdownLabel.innerHTML = 'Tournament Status';
    countdownTimer.innerHTML = 'Completed';
    return;
  }
  
  const nextGame = upcomingMatches[0];
  const diffMs = nextGame.dateUtc - now;
  
  // Convert diff to Hours, Mins, Secs
  const hours = Math.floor(diffMs / (1000 * 60 * 60));
  const mins = Math.floor((diffMs % (1000 * 60 * 60)) / (1000 * 60));
  const secs = Math.floor((diffMs % (1000 * 60)) / 1000);
  
  countdownLabel.innerHTML = `Next Match: ${nextGame.home_name} vs ${nextGame.away_name}`;
  countdownTimer.innerHTML = `${hours.toString().padStart(2, '0')}h ${mins.toString().padStart(2, '0')}m ${secs.toString().padStart(2, '0')}s`;
}
