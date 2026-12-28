
// ==========================================
// HACKFORGE - COMPLETE FINAL FRONTEND SCRIPT
// Public Landing + Secure Login + Full Dashboard
// Fixed: Duplicate SignalR Code and Event Listeners
// ==========================================

const API_BASE = "http://hackforge-yash.flyasp.net/api";
const HUB_URL = "http://hackforge-yash.flyasp.net/hubs/chat";

// ==========================================
// COMMON HELPERS
// ==========================================

function getUserId() {
    return localStorage.getItem("hackForgeUserId");
}

function getElement(id) {
    return document.getElementById(id);
}

function showMessage(id, message, success = true) {
    const element = getElement(id);

    if (element) {
        element.textContent = message;
        element.style.color = success ? "#16865b" : "#dc3545";
    }
}

function escapeHTML(value) {
    return String(value ?? "").replace(/[&<>"']/g, char => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;"
    })[char]);
}

function getArray(data, possibleKeys = []) {
    if (Array.isArray(data)) return data;

    for (const key of possibleKeys) {
        if (Array.isArray(data?.[key])) {
            return data[key];
        }
    }

    return [];
}

function getValue(data, ...keys) {
    for (const key of keys) {
        if (data?.[key] !== undefined && data[key] !== null) {
            return data[key];
        }
    }

    return undefined;
}

function getNumber(data, ...keys) {
    const value = getValue(data, ...keys);
    const number = Number(value);

    return Number.isFinite(number) ? number : 0;
}

function normalizeSkills(skills) {
    if (!skills) return [];

    if (Array.isArray(skills)) {
        return skills.map(skill => {
            if (typeof skill === "string") return skill;

            return getValue(
                skill,
                "skillName",
                "SkillName",
                "name",
                "Name"
            ) || "";
        }).filter(Boolean);
    }

    if (typeof skills === "string") {
        return skills.split(",").map(x => x.trim()).filter(Boolean);
    }

    return [];
}

function getInitials(name) {
    return String(name || "P")
        .trim()
        .split(/\s+/)
        .slice(0, 2)
        .map(part => part.charAt(0).toUpperCase())
        .join("");
}

// ==========================================
// CHAT STATE
// ==========================================

let chatConnection = null;
let selectedChatTeamId = null;
let sendingChatMessage = false;

// ==========================================
// AUTHENTICATION AND API REQUESTS
// ==========================================

async function apiRequest(url, method = "GET", body = null) {
    const options = {
        method,
        headers: {
            "Content-Type": "application/json",
            "Accept": "application/json"
        }
    };

    const isAuthRequest =
        /\/Auth\/(login|register)(\?|$)/i.test(url);

    const token = sessionStorage.getItem("hackForgeToken");

    if (token && !isAuthRequest) {
        options.headers.Authorization = `Bearer ${token}`;
    }

    if (body !== null) {
        options.body = JSON.stringify(body);
    }

    const response = await fetch(url, options);

    let data = {};

    try {
        const responseText = await response.text();
        data = responseText ? JSON.parse(responseText) : {};
    } catch {
        data = {};
    }

    if (response.status === 401 && !isAuthRequest) {
        sessionStorage.removeItem("hackForgeToken");

        localStorage.removeItem("hackForgeUserId");
        localStorage.removeItem("hackForgeUserName");
        localStorage.removeItem("hackForgeUserEmail");
        localStorage.removeItem("hackForgeUserRole");

        if (chatConnection) {
            try {
                await chatConnection.stop();
            } catch { }

            chatConnection = null;
        }

        selectedChatTeamId = null;
        setChatConnectionState(false);

        showPublicSite();

        throw new Error(
            "Your session has expired. Please login again."
        );
    }

    if (!response.ok) {
        throw new Error(
            data.message ||
            data.title ||
            data.detail ||
            `Request failed with status ${response.status}`
        );
    }

    return data;
}

// ==========================================
// PUBLIC SITE / PRIVATE APP
// ==========================================

function showPublicSite() {
    const publicSite = getElement("public-site");
    const appShell = getElement("app-shell");

    if (publicSite) publicSite.hidden = false;
    if (appShell) appShell.hidden = true;

    updateAdminNavigation();
}

function showPrivateApp() {
    const publicSite = getElement("public-site");
    const appShell = getElement("app-shell");

    if (publicSite) publicSite.hidden = true;
    if (appShell) appShell.hidden = false;

    updateAdminNavigation();

    const defaultSection = isInstitutionAdminUser()
        ? "institution-dashboard"
        : "dashboard";

    const defaultButton = document.querySelector(
        `[data-section="${defaultSection}"]`
    );

    if (defaultButton) {
        defaultButton.click();
    }
}

function logoutUser() {
    if (chatConnection) {
        chatConnection.stop().catch(() => { });
        chatConnection = null;
    }

    selectedChatTeamId = null;
    sendingChatMessage = false;

    setChatConnectionState(false);

    sessionStorage.removeItem("hackForgeToken");

    localStorage.removeItem("hackForgeUserId");
    localStorage.removeItem("hackForgeUserName");
    localStorage.removeItem("hackForgeUserEmail");
    localStorage.removeItem("hackForgeUserRole");

    showPublicSite();

    showMessage(
        "login-message",
        "You have been logged out successfully!"
    );
}

function isLoggedIn() {
    return Boolean(
        getUserId() &&
        sessionStorage.getItem("hackForgeToken")
    );
}

function requireLogin() {
    if (!isLoggedIn()) {
        alert("Please login to access this feature.");
        showPublicSite();
        return false;
    }

    return true;
}

// ==========================================
// BADGES
// ==========================================

function getStatusBadge(status) {
    const value = String(status || "Upcoming").toLowerCase();

    const badges = {
        upcoming: ["Upcoming", "badge-upcoming"],
        registered: ["Registered", "badge-registered"],
        completed: ["Completed", "badge-completed"],
        online: ["Online", "badge-online"],
        offline: ["Offline", "badge-offline"],
        pending: ["Pending", "badge-pending"],
        read: ["Read", "badge-read"],
        unread: ["Unread", "badge-unread"],
        active: ["Active", "badge-registered"],
        cancelled: ["Cancelled", "badge-pending"]
    };

    const badge = badges[value] || [
        status || "Unknown",
        "badge-default"
    ];

    return `<span class="hf-badge ${badge[1]}">${escapeHTML(badge[0])}</span>`;
}

function getSkillBadge(level) {
    const value = String(level || "Beginner").toLowerCase();

    const classes = {
        advanced: "skill-advanced",
        intermediate: "skill-intermediate",
        beginner: "skill-beginner"
    };

    return `<span class="hf-badge ${classes[value] || "badge-default"}">${escapeHTML(level || "Beginner")}</span>`;
}

function getMatchBadge(score) {
    const percentage = Math.max(
        0,
        Math.min(100, Number(score) || 0)
    );

    let label = "Potential Match";
    let className = "match-potential";

    if (percentage >= 90) {
        label = "Perfect Match";
        className = "match-perfect";
    } else if (percentage >= 70) {
        label = "Strong Match";
        className = "match-strong";
    } else if (percentage >= 40) {
        label = "Good Match";
        className = "match-good";
    }

    return `<span class="hf-badge ${className}">${label} Â· ${percentage}%</span>`;
}

function renderSkillChips(skills) {
    const list = normalizeSkills(skills);

    if (!list.length) {
        return `<span class="skill-empty">No skills added</span>`;
    }

    return list.map(skill =>
        `<span class="hf-skill-chip">${escapeHTML(skill)}</span>`
    ).join("");
}

function getLeaderboardRankBadge(index) {
    const rank = index + 1;

    if (rank === 1) {
        return `<span class="leaderboard-rank-badge rank-gold">ðŸ¥‡ #1</span>`;
    }

    if (rank === 2) {
        return `<span class="leaderboard-rank-badge rank-silver">ðŸ¥ˆ #2</span>`;
    }

    if (rank === 3) {
        return `<span class="leaderboard-rank-badge rank-bronze">ðŸ¥‰ #3</span>`;
    }

    return `<span class="leaderboard-rank-badge">#${rank}</span>`;
}

// ==========================================
// REGISTER
// ==========================================

// ==========================================
// LOAD APPROVED COLLEGES / UNIVERSITIES
// ==========================================

async function loadApprovedInstitutions() {
    const select = getElement("register-institution");

    if (!select) return;

    try {
        const response = await fetch(
            `${API_BASE}/Institution/approved`
        );

        if (!response.ok) {
            throw new Error("Unable to load institutions.");
        }

        const result = await response.json();

        const institutions = getArray(result, [
            "institutions",
            "Institutions",
            "data",
            "items"
        ]);

        select.innerHTML =
            '<option value="">Register without institution</option>';

        institutions.forEach(institution => {
            const id = getValue(institution, "id", "Id");
            const name = getValue(institution, "name", "Name");

            if (id == null || !name) return;

            const option = document.createElement("option");

            option.value = id;
            option.textContent = name;

            select.appendChild(option);
        });

        if (!institutions.length) {
            select.innerHTML =
                '<option value="">No approved institutions available</option>';
        }

    } catch (error) {
        console.error("Institution loading error:", error);

        select.innerHTML =
            '<option value="">Register without institution</option>';
    }
}


async function registerUser(event) {
    event.preventDefault();

    const fullName = getElement("register-name")?.value.trim();
    const email = getElement("register-email")?.value.trim();
    const password = getElement("register-password")?.value;

    const institutionValue =
        getElement("register-institution")?.value || "";

    const institutionId = institutionValue
        ? Number(institutionValue)
        : null;

    if (!fullName || !email || !password) {
        showMessage(
            "register-message",
            "Please fill in all required fields.",
            false
        );
        return;
    }

    try {
        const result = await apiRequest(
            `${API_BASE}/Auth/register`,
            "POST",
            {
                fullName,
                email,
                password,
                institutionId
            }
        );

        showMessage(
            "register-message",
            result.message || "Account created successfully!"
        );

        getElement("register-form")?.reset();

    } catch (error) {
        showMessage(
            "register-message",
            error.message,
            false
        );
    }
}
// ==========================================
// LOGIN
// ==========================================

async function loginUser(event) {
    event.preventDefault();

    const email = getElement("login-email")?.value.trim();
    const password = getElement("login-password")?.value;

    if (!email || !password) {
        showMessage(
            "login-message",
            "Please enter your email and password.",
            false
        );
        return;
    }

    try {
        const result = await apiRequest(
            `${API_BASE}/Auth/login`,
            "POST",
            { email, password }
        );

        if (result.userId == null || !result.token) {
            throw new Error(
                "Login response is missing user ID or JWT token."
            );
        }

        sessionStorage.setItem("hackForgeToken", result.token);

        localStorage.setItem("hackForgeUserId", result.userId);
        localStorage.setItem(
            "hackForgeUserName",
            result.fullName || ""
        );
        localStorage.setItem(
            "hackForgeUserEmail",
            result.email || email
        );
        localStorage.setItem(
            "hackForgeUserRole",
            result.role || "Participant"
        );

        showPrivateApp();

        showMessage(
            "login-message",
            result.message || "Login successful!"
        );

        await Promise.allSettled([
            loadDashboard(),
            loadHackathons(),
            loadTeams(),
            loadLeaderboard(),
            loadUserProfile(),
            loadNotifications(),
            loadChatTeams()
        ]);

        if (isAdminUser()) {
            await loadAdminPanel();
        }

        if (isInstitutionAdminUser()) {
            await loadInstitutionDashboard();
        }

    } catch (error) {
        showMessage("login-message", error.message, false);
    }
}

// ==========================================
// HACKATHONS
// ==========================================

function getHackathonArray(result) {
    return getArray(result, [
        "hackathons",
        "Hackathons",
        "items",
        "Items",
        "data",
        "results"
    ]);
}

async function loadHackathons() {
    if (!requireLogin()) return;

    const container = getElement("hackathon-container");
    if (!container) return;

    container.innerHTML = "<p>Loading hackathons...</p>";

    try {
        const result = await apiRequest(
            `${API_BASE}/Hackathon?page=1&pageSize=50`
        );

        const hackathons = getHackathonArray(result);
        let registeredIds = [];

        try {
            const registrationResult = await apiRequest(
                `${API_BASE}/HackathonRegistration/user/${getUserId()}`
            );

            const registrations = getArray(
                registrationResult,
                ["registrations", "Registrations", "data"]
            );

            registeredIds = registrations.map(item =>
                Number(getValue(item, "hackathonId", "HackathonId"))
            );

        } catch (error) {
            console.warn(
                "Registration status unavailable:",
                error.message
            );
        }

        if (!hackathons.length) {
            container.innerHTML = `
                <div class="feature-card empty-state">
                    <h3>No Hackathons Yet</h3>
                    <p>New hackathons will appear here when available.</p>
                </div>
            `;

            await loadHackathonOptions(hackathons);
            return;
        }

        container.innerHTML = hackathons.map(hackathon => {
            const id = getValue(
                hackathon,
                "id",
                "hackathonId",
                "Id"
            );

            const registered = registeredIds.includes(Number(id));

            const title = getValue(
                hackathon,
                "title",
                "Title",
                "name",
                "Name"
            ) || "Hackathon";

            const status = getValue(
                hackathon,
                "status",
                "Status"
            ) || "Upcoming";

            const mode = getValue(
                hackathon,
                "mode",
                "Mode"
            ) || "Not specified";

            return `
                <div class="hackathon-card premium-hackathon-card">
                    <div class="card-badge-row">
                        ${getStatusBadge(status)}
                        ${getStatusBadge(mode)}
                    </div>

                    <h3>${escapeHTML(title)}</h3>

                    <p>${escapeHTML(
                getValue(
                    hackathon,
                    "description",
                    "Description"
                ) || ""
            )}</p>

                    <div class="hackathon-details">
                        <p><strong>Theme:</strong> ${escapeHTML(
                getValue(
                    hackathon,
                    "theme",
                    "Theme"
                ) || "Not specified"
            )}</p>

                        <p><strong>Location:</strong> ${escapeHTML(
                getValue(
                    hackathon,
                    "location",
                    "Location"
                ) || "Not specified"
            )}</p>

                        <p><strong>Mode:</strong> ${escapeHTML(mode)}</p>
                    </div>

                    <div class="hackathon-card-footer">
                        ${registered
                    ? getStatusBadge("Registered")
                    : getStatusBadge(status)}

                        <button
                            type="button"
                            class="register-hackathon-btn"
                            data-hackathon-id="${escapeHTML(id)}"
                            ${registered ? "disabled" : ""}
                        >
                            ${registered
                    ? "Already Registered"
                    : "Register Now"}
                        </button>
                    </div>
                </div>
            `;
        }).join("");

        await loadHackathonOptions(hackathons);

        showMessage(
            "hackathon-status",
            `${hackathons.length} hackathon(s) loaded successfully.`
        );

    } catch (error) {
        container.innerHTML = `
            <p>Unable to load hackathons: ${escapeHTML(error.message)}</p>
        `;

        showMessage("hackathon-status", error.message, false);
    }
}

async function loadHackathonOptions(existingHackathons = null) {
    const select = getElement("team-hackathon");
    if (!select) return;

    try {
        let hackathons = existingHackathons;

        if (!hackathons) {
            const result = await apiRequest(
                `${API_BASE}/Hackathon?page=1&pageSize=50`
            );

            hackathons = getHackathonArray(result);
        }

        select.innerHTML =
            `<option value="">Select a Hackathon</option>`;

        hackathons.forEach(hackathon => {
            const id = getValue(
                hackathon,
                "id",
                "hackathonId",
                "Id"
            );

            const title = getValue(
                hackathon,
                "title",
                "Title",
                "name",
                "Name"
            ) || `Hackathon ${id}`;

            const option = document.createElement("option");

            option.value = id;
            option.textContent = title;

            select.appendChild(option);
        });

    } catch (error) {
        select.innerHTML =
            `<option value="">Unable to load hackathons</option>`;

        console.error("Hackathon options error:", error);
    }
}

// ==========================================
// HACKATHON REGISTRATION
// ==========================================

async function registerForHackathon(hackathonId) {
    if (!requireLogin()) return;

    const userId = getUserId();

    if (!hackathonId) {
        alert("Invalid hackathon.");
        return;
    }

    try {
        const result = await apiRequest(
            `${API_BASE}/HackathonRegistration`,
            "POST",
            {
                hackathonId: Number(hackathonId),
                userId: Number(userId)
            }
        );

        alert(result.message || "Successfully registered!");

        await Promise.allSettled([
            loadHackathons(),
            loadUserProfile(),
            loadDashboard()
        ]);

    } catch (error) {
        alert(error.message);
    }
}

// ==========================================
// TEAM MANAGEMENT
// ==========================================

async function loadTeams() {
    if (!requireLogin()) return;

    const container = getElement("available-teams");
    if (!container) return;

    container.innerHTML = "<p>Loading teams...</p>";

    try {
        const result = await apiRequest(`${API_BASE}/Team`);

        const teams = getArray(result, [
            "teams",
            "Teams",
            "data",
            "items"
        ]);

        if (!teams.length) {
            container.innerHTML = `
                <div class="feature-card">
                    <h3>No Teams Available</h3>
                    <p>Create the first team on HackForge!</p>
                </div>
            `;

            showMessage("team-list-status", "No teams found.");
            return;
        }

        container.innerHTML = teams.map(team => {
            const id = getValue(team, "id", "Id");

            const name = getValue(
                team,
                "teamName",
                "TeamName"
            ) || "Team";

            const description = getValue(
                team,
                "description",
                "Description"
            ) || "No description available.";

            const hackathonId = getValue(
                team,
                "hackathonId",
                "HackathonId"
            );

            const leaderId = getValue(
                team,
                "leaderId",
                "LeaderId"
            );

            return `
                <div class="feature-card team-card">
                    <h3>ðŸš€ ${escapeHTML(name)}</h3>
                    <p>${escapeHTML(description)}</p>

                    <p><strong>Team ID:</strong> ${escapeHTML(id)}</p>
                    <p><strong>Hackathon ID:</strong> ${escapeHTML(hackathonId)}</p>
                    <p><strong>Leader ID:</strong> ${escapeHTML(leaderId)}</p>

                    <div class="team-card-actions">
                        <button
                            type="button"
                            class="join-team-btn btn btn-primary"
                            data-team-id="${escapeHTML(id)}"
                        >
                            Join Team
                        </button>

                        <button
                            type="button"
                            class="view-team-members-btn btn btn-outline"
                            data-team-id="${escapeHTML(id)}"
                        >
                            View Members
                        </button>
                    </div>
                </div>
            `;
        }).join("");

        showMessage(
            "team-list-status",
            `${teams.length} team(s) loaded successfully.`
        );

    } catch (error) {
        container.innerHTML = `
            <p>Unable to load teams: ${escapeHTML(error.message)}</p>
        `;

        showMessage("team-list-status", error.message, false);
    }
}

async function createTeam(event) {
    event.preventDefault();

    if (!requireLogin()) return;

    const userId = getUserId();

    const teamName = getElement("team-name")?.value.trim();
    const description = getElement("team-description")?.value.trim();
    const hackathonId = getElement("team-hackathon")?.value;

    if (!teamName || !description || !hackathonId) {
        showMessage(
            "create-team-status",
            "Please complete all team details.",
            false
        );
        return;
    }

    try {
        const result = await apiRequest(
            `${API_BASE}/Team`,
            "POST",
            {
                teamName,
                description,
                hackathonId: Number(hackathonId),
                leaderId: Number(userId)
            }
        );

        showMessage(
            "create-team-status",
            result.message || "Team created successfully!"
        );

        getElement("create-team-form")?.reset();

        await Promise.allSettled([
            loadTeams(),
            loadLeaderboard(),
            loadDashboard(),
            loadChatTeams()
        ]);

    } catch (error) {
        showMessage(
            "create-team-status",
            error.message,
            false
        );
    }
}

async function joinTeam(teamId) {
    if (!requireLogin()) return;

    const userId = getUserId();

    try {
        const result = await apiRequest(
            `${API_BASE}/TeamMember/join`,
            "POST",
            {
                teamId: Number(teamId),
                userId: Number(userId)
            }
        );

        alert(
            result.message ||
            "You have successfully joined the team!"
        );

        await Promise.allSettled([
            loadTeams(),
            loadLeaderboard(),
            loadUserProfile(),
            loadDashboard(),
            loadChatTeams()
        ]);

    } catch (error) {
        alert(error.message);
    }
}



async function loadTeamMembers(teamId) {
    if (!requireLogin()) return;

    const container = getElement("team-members-container");
    if (!container) return;

    container.innerHTML = "<p>Loading team members...</p>";

    try {
        const result = await apiRequest(
            `${API_BASE}/TeamMember/team/${teamId}`
        );

        const members = getArray(result, [
            "members",
            "Members",
            "teamMembers",
            "TeamMembers",
            "data"
        ]);

        if (!members.length) {
            container.innerHTML = `
                <div class="feature-card">
                    <p>No members found for this team.</p>
                </div>
            `;
            return;
        }

        const leaderId = getValue(result, "leaderId", "LeaderId");

        const teamName = getValue(
            result,
            "teamName",
            "TeamName"
        ) || "Team";

        container.innerHTML = `
            <div class="feature-card">
                <h3>ðŸ‘¥ Team Members</h3>
                <p><strong>Team:</strong> ${escapeHTML(teamName)}</p>

                <div class="team-member-list">
                    ${members.map(member => {
            const name = getValue(
                member,
                "memberName",
                "MemberName",
                "fullName",
                "FullName",
                "userName",
                "UserName"
            ) || `User ${getValue(member, "userId", "UserId") || ""}`;

            const memberId = getValue(
                member,
                "userId",
                "UserId"
            );

            const role =
                Number(memberId) === Number(leaderId)
                    ? "Leader"
                    : "Member";

            return `
                            <div class="team-member-item">
                                <span class="member-avatar">
                                    ${escapeHTML(getInitials(name))}
                                </span>
                                <div>
                                    <strong>${escapeHTML(name)}</strong>
                                    <p>User ID: ${escapeHTML(memberId ?? "")}</p>
                                    <small>${role}</small>
                                </div>
                            </div>
                        `;
        }).join("")}
                </div>
            </div>
        `;

    } catch (error) {
        console.error("Load team members error:", error);

        container.innerHTML = `
            <div class="feature-card">
                <p>Unable to load members: ${escapeHTML(error.message)}</p>
            </div>
        `;
    }
}



// ==========================================
// TEAM MATCHING
// ==========================================

async function loadTeamRecommendations() {
    if (!requireLogin()) return;

    const container = getElement("team-recommendations");
    if (!container) return;

    const userId = getUserId();

    container.innerHTML = "<p>Finding your teammates...</p>";

    try {
        const result = await apiRequest(
            `${API_BASE}/TeamMatching/recommendations/${userId}`
        );

        const recommendations = getArray(result, [
            "recommendations",
            "Recommendations",
            "data",
            "matches"
        ]);

        if (!recommendations.length) {
            container.innerHTML = `
                <div class="feature-card">
                    <h3>No Recommendations Yet</h3>
                    <p>
                        Add technical skills to your profile
                        to discover compatible teammates.
                    </p>
                </div>
            `;
            return;
        }

        container.innerHTML = recommendations.map(person => {
            const name = getValue(
                person,
                "fullName",
                "FullName",
                "name",
                "Name"
            ) || "Participant";

            const email = getValue(person, "email", "Email") || "";

            const score = getNumber(
                person,
                "matchScore",
                "MatchScore",
                "score",
                "Score",
                "matchPercentage",
                "MatchPercentage"
            );

            const skills = normalizeSkills(
                getValue(
                    person,
                    "complementarySkills",
                    "ComplementarySkills",
                    "skills",
                    "Skills"
                )
            );

            const sharedSkills = normalizeSkills(
                getValue(person, "sharedSkills", "SharedSkills")
            );

            const personId = getValue(
                person,
                "userId",
                "UserId",
                "id",
                "Id"
            );

            return `
                <div class="feature-card recommendation-card">
                    <div class="recommendation-avatar">
                        ${escapeHTML(getInitials(name))}
                    </div>

                    <h3>${escapeHTML(name)}</h3>
                    <p>${escapeHTML(email)}</p>

                    <div class="recommendation-score">
                        ${getMatchBadge(score)}
                    </div>

                    <div class="recommendation-skills">
                        <h4>Complementary Skills</h4>
                        ${renderSkillChips(skills)}
                    </div>

                    <div class="recommendation-skills">
                        <h4>Shared Skills</h4>
                        ${renderSkillChips(sharedSkills)}
                    </div>

                    <p>
                        <strong>Participant ID:</strong>
                        ${escapeHTML(personId)}
                    </p>
                </div>
            `;
        }).join("");

    } catch (error) {
        container.innerHTML = `
            <div class="feature-card">
                <p>${escapeHTML(error.message)}</p>
            </div>
        `;
    }
}

// ==========================================
// LEADERBOARD
// ==========================================


async function loadLeaderboard() {
    if (!requireLogin()) return;

    const container = getElement("leaderboard-container");
    if (!container) return;

    container.innerHTML =
        `<tr><td colspan="5">Loading leaderboard...</td></tr>`;

    try {
        const result = await apiRequest(`${API_BASE}/Team`);

        const teams = getArray(result, [
            "teams", "Teams", "data"
        ]);

        if (!teams.length) {
            container.innerHTML =
                `<tr><td colspan="5">No teams available.</td></tr>`;
            return;
        }

        const teamStats = await Promise.all(
            teams.map(async team => {
                const teamId = getValue(team, "id", "Id");
                let memberCount = 0;

                try {
                    const membersResult = await apiRequest(
                        `${API_BASE}/TeamMember/team/${teamId}`
                    );

                    const members = getArray(membersResult, [
                        "members",
                        "Members",
                        "teamMembers",
                        "TeamMembers",
                        "data"
                    ]);

                    memberCount = members.length;

                } catch (error) {
                    console.warn(
                        "Member count unavailable:",
                        error.message
                    );
                }

                return { team, memberCount };
            })
        );

        teamStats.sort(
            (a, b) => b.memberCount - a.memberCount
        );

        container.innerHTML = teamStats.map((item, index) => {
            const team = item.team;

            return `
                <tr>
                    <td>${getLeaderboardRankBadge(index)}</td>

                    <td>
                        <strong>
                            ${escapeHTML(
                getValue(team, "teamName", "TeamName") || "Team"
            )}
                        </strong>
                    </td>

                    <td>
                        <strong>${item.memberCount}</strong>
                    </td>

                    <td>
                        ${escapeHTML(
                getValue(team, "hackathonId", "HackathonId")
            )}
                    </td>

                    <td>
                        ${escapeHTML(
                getValue(team, "leaderId", "LeaderId")
            )}
                    </td>
                </tr>
            `;
        }).join("");

        showMessage(
            "leaderboard-status",
            "Leaderboard updated successfully!"
        );

    } catch (error) {
        container.innerHTML = `
            <tr>
                <td colspan="5">${escapeHTML(error.message)}</td>
            </tr>
        `;

        showMessage(
            "leaderboard-status",
            error.message,
            false
        );
    }
}


// ==========================================
// DASHBOARD
// ==========================================

async function loadDashboard() {
    if (!requireLogin()) return;

    try {
        const result = await apiRequest(
            `${API_BASE}/Dashboard/summary`
        );

        const statistics =
            result?.statistics ||
            result?.Statistics ||
            result?.data?.statistics ||
            result?.data?.Statistics ||
            result?.data ||
            result;

        const dashboardValues = {
            totalUsers: Number(
                statistics?.totalUsers ??
                statistics?.TotalUsers ??
                0
            ),

            totalHackathons: Number(
                statistics?.totalHackathons ??
                statistics?.TotalHackathons ??
                0
            ),

            totalTeams: Number(
                statistics?.totalTeams ??
                statistics?.TotalTeams ??
                0
            ),

            totalParticipants: Number(
                statistics?.totalParticipants ??
                statistics?.TotalParticipants ??
                0
            ),

            totalRegistrations: Number(
                statistics?.totalRegistrations ??
                statistics?.TotalRegistrations ??
                0
            )
        };

        Object.entries(dashboardValues).forEach(([id, value]) => {
            const element = getElement(id);

            if (element) {
                element.textContent = value;
            }
        });

        updateAnalytics(dashboardValues);

        showMessage(
            "dashboard-status",
            result?.message ||
            "Dashboard statistics retrieved successfully!"
        );

    } catch (error) {
        console.error("Dashboard loading failed:", error);

        showMessage(
            "dashboard-status",
            error.message,
            false
        );
    }
}

// ==========================================
// ANALYTICS
// ==========================================

function updateAnalytics(stats) {
    const {
        totalUsers,
        totalHackathons,
        totalTeams,
        totalParticipants,
        totalRegistrations
    } = stats;

    const teamFormationRate = totalParticipants > 0
        ? (totalTeams / totalParticipants) * 100
        : 0;

    const registrationRate = totalUsers > 0
        ? (totalRegistrations / totalUsers) * 100
        : 0;

    const averageTeamSize = totalTeams > 0
        ? totalParticipants / totalTeams
        : 0;

    const teamRateElement = getElement("analytics-team-rate");
    const teamBar = getElement("analytics-team-bar");

    const registrationRateElement =
        getElement("analytics-registration-rate");

    const registrationBar =
        getElement("analytics-registration-bar");

    const averageElement =
        getElement("analytics-average-team");

    const averageBar =
        getElement("analytics-average-bar");

    if (teamRateElement) {
        teamRateElement.textContent =
            `${teamFormationRate.toFixed(1)}%`;
    }

    if (teamBar) {
        teamBar.style.width =
            `${Math.min(teamFormationRate, 100)}%`;
    }

    if (registrationRateElement) {
        registrationRateElement.textContent =
            `${registrationRate.toFixed(1)}%`;
    }

    if (registrationBar) {
        registrationBar.style.width =
            `${Math.min(registrationRate, 100)}%`;
    }

    if (averageElement) {
        averageElement.textContent =
            averageTeamSize.toFixed(1);
    }

    if (averageBar) {
        averageBar.style.width =
            `${Math.min(averageTeamSize * 20, 100)}%`;
    }

    const insights = getElement("analytics-insights");

    if (insights) {
        insights.innerHTML = `
            <div class="insight-item">
                <strong>Platform Users:</strong> ${totalUsers}
            </div>

            <div class="insight-item">
                <strong>Available Hackathons:</strong> ${totalHackathons}
            </div>

            <div class="insight-item">
                <strong>Created Teams:</strong> ${totalTeams}
            </div>

            <div class="insight-item">
                <strong>Total Participants:</strong> ${totalParticipants}
            </div>

            <div class="insight-item">
                <strong>Hackathon Registrations:</strong> ${totalRegistrations}
            </div>
        `;
    }
}

// ==========================================
// PROFILE
// ==========================================


async function loadUserProfile() {
    if (!requireLogin()) return;

    const userId = getUserId();

    try {
        const result = await apiRequest(
            `${API_BASE}/UserProfile/${userId}`
        );

        const profile =
            result.profile ||
            result.Profile ||
            result.data ||
            result;

        // Full Name
        const nameElement = getElement("profile-name");

        if (nameElement) {
            nameElement.value =
                getValue(profile, "fullName", "FullName") || "";
        }

        // Email
        const emailElement = getElement("profile-email");

        if (emailElement) {
            emailElement.value =
                getValue(profile, "email", "Email") || "";
        }

        // Account Role
        const roleElement = getElement("profile-role");

        if (roleElement) {
            roleElement.value =
                getValue(profile, "role", "Role") || "Participant";
        }

        // Institution details
        const institutionName =
            getValue(profile, "institutionName", "InstitutionName");

        const institutionCity =
            getValue(profile, "institutionCity", "InstitutionCity");

        const institutionCountry =
            getValue(profile, "institutionCountry", "InstitutionCountry");

        const institutionId =
            getValue(profile, "institutionId", "InstitutionId");

        // Create institution section if it doesn't already exist
        let institutionContainer =
            getElement("profile-institution");

        if (!institutionContainer && roleElement) {
            institutionContainer = document.createElement("div");
            institutionContainer.id = "profile-institution";
            institutionContainer.className = "profile-institution";

            const roleGroup =
                roleElement.closest(".form-group") ||
                roleElement.parentElement;

            roleGroup.insertAdjacentElement(
                "afterend",
                institutionContainer
            );
        }

        if (institutionContainer) {
            institutionContainer.innerHTML = institutionId
                ? `
                    <h3>College / University</h3>

                    <p>
                        <strong>Institution:</strong>
                        ${escapeHTML(institutionName || "Not available")}
                    </p>

                    <p>
                        <strong>Institution ID:</strong>
                        ${escapeHTML(String(institutionId))}
                    </p>

                    <p>
                        <strong>City:</strong>
                        ${escapeHTML(institutionCity || "Not available")}
                    </p>

                    <p>
                        <strong>Country:</strong>
                        ${escapeHTML(institutionCountry || "Not available")}
                    </p>
                `
                : `
                    <h3>College / University</h3>
                    <p>No institution linked to your account.</p>
                `;
        }

        // Skills - backend returns these outside profile
        const skillsContainer = getElement("profile-skills");

        if (skillsContainer) {
            const skills = getArray(
                getValue(result, "skills", "Skills"),
                ["data", "items"]
            );

            skillsContainer.innerHTML = skills.length
                ? skills.map(skill => `
                    <div class="profile-skill-item">
                        <strong>
                            ${escapeHTML(
                    getValue(skill, "skillName", "SkillName") || "Skill"
                )}
                        </strong>

                        ${getSkillBadge(
                    getValue(skill, "skillLevel", "SkillLevel")
                )}
                    </div>
                `).join("")
                : "<p>No skills added yet.</p>";
        }

        // Teams
        const teamsContainer = getElement("profile-teams");

        if (teamsContainer) {
            const teams = getArray(
                getValue(result, "teams", "Teams"),
                ["data", "items"]
            );

            teamsContainer.innerHTML = teams.length
                ? teams.map(team => `
                    <div class="profile-team-item">
                        <strong>
                            ${escapeHTML(
                    getValue(team, "teamName", "TeamName") || "Team"
                )}
                        </strong>
                    </div>
                `).join("")
                : "<p>You have not joined any teams yet.</p>";
        }

        // Hackathon Registrations
        const registrationsContainer =
            getElement("profile-registrations");

        if (registrationsContainer) {
            const registrations = getArray(
                getValue(result, "registrations", "Registrations"),
                ["data", "items"]
            );

            registrationsContainer.innerHTML = registrations.length
                ? registrations.map(registration => `
                    <div class="profile-registration-item">
                        <strong>
                            ${escapeHTML(
                    getValue(
                        registration,
                        "hackathonTitle",
                        "HackathonTitle",
                        "title",
                        "Title"
                    ) || "Hackathon"
                )}
                        </strong>

                        ${getStatusBadge(
                    getValue(
                        registration,
                        "status",
                        "Status"
                    ) || "Registered"
                )}
                    </div>
                `).join("")
                : "<p>No hackathon registrations found.</p>";
        }

        showMessage(
            "profile-status",
            "Profile loaded successfully!"
        );

    } catch (error) {
        showMessage(
            "profile-status",
            error.message,
            false
        );
    }
}


async function updateUserProfile(event) {
    event.preventDefault();

    if (!requireLogin()) return;

    const userId = getUserId();

    const fullName = getElement("profile-name")?.value.trim();
    const email = getElement("profile-email")?.value.trim();

    if (!fullName || !email) {
        showMessage(
            "profile-status",
            "Please enter your name and email.",
            false
        );
        return;
    }

    try {
        const result = await apiRequest(
            `${API_BASE}/UserProfile/${userId}`,
            "PUT",
            { fullName, email }
        );

        localStorage.setItem("hackForgeUserName", fullName);
        localStorage.setItem("hackForgeUserEmail", email);

        showMessage(
            "profile-status",
            result.message || "Profile updated successfully!"
        );

        await loadUserProfile();

    } catch (error) {
        showMessage(
            "profile-status",
            error.message,
            false
        );
    }
}

// ==========================================
// NOTIFICATIONS
// ==========================================

async function loadNotifications() {
    if (!requireLogin()) return;

    const container = getElement("notification-container");
    const userId = getUserId();

    if (!container) return;

    container.innerHTML = "<p>Loading notifications...</p>";

    try {
        const result = await apiRequest(
            `${API_BASE}/Notification/user/${userId}`
        );

        const notifications = getArray(result, [
            "notifications",
            "Notifications",
            "data",
            "items"
        ]);

        const totalElement = getElement("notification-count");
        const unreadElement = getElement("unread-count");

        if (totalElement) {
            totalElement.textContent = notifications.length;
        }

        const unreadNotifications = notifications.filter(
            notification => {
                const isRead = getValue(
                    notification,
                    "isRead",
                    "IsRead",
                    "read",
                    "Read"
                );

                return isRead === false || isRead === 0;
            }
        );

        if (unreadElement) {
            unreadElement.textContent =
                unreadNotifications.length;
        }

        if (!notifications.length) {
            container.innerHTML = `
                <div class="feature-card">
                    <h3>ðŸŽ‰ All Caught Up!</h3>
                    <p>You don't have any notifications yet.</p>
                </div>
            `;
            return;
        }

        container.innerHTML = notifications.map(notification => {
            const id = getValue(
                notification,
                "id",
                "Id",
                "notificationId",
                "NotificationId"
            );

            const message = getValue(
                notification,
                "message",
                "Message"
            ) || "You have a new notification.";

            const isRead = getValue(
                notification,
                "isRead",
                "IsRead",
                "read",
                "Read"
            );

            const createdAt = getValue(
                notification,
                "createdAt",
                "CreatedAt"
            );

            const dateText = createdAt
                ? new Date(createdAt).toLocaleString()
                : "Date unavailable";

            return `
                <div class="feature-card notification-card">
                    <div class="notification-card-header">
                        <h3>ðŸ”” Notification</h3>
                        ${getStatusBadge(isRead ? "Read" : "Unread")}
                    </div>

                    <p>${escapeHTML(message)}</p>
                    <small>${escapeHTML(dateText)}</small>

                    <div class="notification-actions">
                        ${!isRead ? `
                            <button
                                type="button"
                                class="mark-notification-read btn btn-primary"
                                data-notification-id="${escapeHTML(id)}"
                            >
                                Mark as Read
                            </button>
                        ` : ""}

                        <button
                            type="button"
                            class="delete-notification btn btn-secondary"
                            data-notification-id="${escapeHTML(id)}"
                        >
                            Delete
                        </button>
                    </div>
                </div>
            `;
        }).join("");

        showMessage(
            "notification-status",
            "Notifications loaded successfully!"
        );

    } catch (error) {
        container.innerHTML = `
            <div class="feature-card">
                <p>${escapeHTML(error.message)}</p>
            </div>
        `;

        showMessage(
            "notification-status",
            error.message,
            false
        );
    }
}

async function markNotificationRead(notificationId) {
    try {
        const result = await apiRequest(
            `${API_BASE}/Notification/read/${notificationId}`,
            "PUT"
        );

        showMessage(
            "notification-status",
            result.message || "Notification marked as read."
        );

        await loadNotifications();

    } catch (error) {
        showMessage(
            "notification-status",
            error.message,
            false
        );
    }
}

async function deleteNotification(notificationId) {
    if (!confirm("Are you sure you want to delete this notification?")) {
        return;
    }

    try {
        const result = await apiRequest(
            `${API_BASE}/Notification/${notificationId}`,
            "DELETE"
        );

        showMessage(
            "notification-status",
            result.message || "Notification deleted successfully."
        );

        await loadNotifications();

    } catch (error) {
        showMessage(
            "notification-status",
            error.message,
            false
        );
    }
}

// ==========================================
// ADMIN AUTHORIZATION
// ==========================================

function isAdminUser() {
    const role = localStorage.getItem("hackForgeUserRole");

    return String(role || "").toLowerCase() === "admin";
}

// Check whether logged-in user is Institution Admin
function isInstitutionAdminUser() {
    const role = localStorage.getItem("hackForgeUserRole");

    return String(role || "").toLowerCase() === "institutionadmin";
}

function updateAdminNavigation() {
    const adminLink = getElement("admin-sidebar-item");
    const adminPanel = getElement("admin-panel");

    const institutionLink = getElement("institution-sidebar-item");
    const institutionDashboard = getElement("institution-dashboard");

    const loggedIn = isLoggedIn();

    const adminAllowed = loggedIn && isAdminUser();

    const institutionAllowed =
        loggedIn && isInstitutionAdminUser();

    // Admin navigation
    if (adminLink) {
        adminLink.hidden = !adminAllowed;
    }

    if (adminPanel) {
        adminPanel.hidden = !adminAllowed;
    }

    // Institution Admin navigation
    if (institutionLink) {
        institutionLink.hidden = !institutionAllowed;
    }

    if (institutionDashboard) {
        institutionDashboard.hidden = !institutionAllowed;
    }
}

// ==========================================
// ADMIN DASHBOARD
// ==========================================


async function loadAdminPanel() {
    const status = getElement("admin-status");

    if (!isLoggedIn() || !isAdminUser()) {
        updateAdminNavigation();

        if (status) {
            status.textContent =
                "Access denied. Admin login required.";
        }

        return;
    }

    if (status) {
        status.textContent =
            "Loading secure admin information...";
    }

    try {
        const results = await Promise.all([
            apiRequest(`${API_BASE}/Admin/dashboard`),
            apiRequest(`${API_BASE}/Admin/users`),
            apiRequest(`${API_BASE}/Admin/hackathons`),
            apiRequest(`${API_BASE}/Admin/teams`)
        ]);

        const dashboard =
            results[0].statistics ||
            results[0].Statistics ||
            results[0];

        const users = getArray(
            results[1],
            ["users", "Users", "data"]
        );

        const hackathons = getArray(
            results[2],
            ["hackathons", "Hackathons", "data"]
        );

        const teams = getArray(
            results[3],
            ["teams", "Teams", "data"]
        );

        // Main Statistics
        setAdminStatistic(
            "admin-total-users",
            getNumber(dashboard, "totalUsers", "TotalUsers")
        );

        setAdminStatistic(
            "admin-total-hackathons",
            getNumber(dashboard, "totalHackathons", "TotalHackathons")
        );

        setAdminStatistic(
            "admin-total-teams",
            getNumber(dashboard, "totalTeams", "TotalTeams")
        );

        setAdminStatistic(
            "admin-total-registrations",
            getNumber(dashboard, "totalRegistrations", "TotalRegistrations")
        );

        // Role-wise User Statistics
        const roleCounts = {
            Admin: 0,
            Participant: 0,
            InstitutionAdmin: 0
        };

        users.forEach(user => {
            const role = String(
                getValue(user, "role", "Role") || "Participant"
            );

            if (roleCounts[role] !== undefined) {
                roleCounts[role]++;
            }
        });

        const adminRoleStats = getElement("admin-role-statistics");

        if (adminRoleStats) {
            adminRoleStats.innerHTML = `
                <div class="hf-admin-role-stat">
                    <strong>${roleCounts.Admin}</strong>
                    <span>Admins</span>
                </div>

                <div class="hf-admin-role-stat">
                    <strong>${roleCounts.Participant}</strong>
                    <span>Participants</span>
                </div>

                <div class="hf-admin-role-stat">
                    <strong>${roleCounts.InstitutionAdmin}</strong>
                    <span>Institution Admins</span>
                </div>
            `;
        }

        renderAdminUsers(users);
        renderAdminHackathons(hackathons);
        renderAdminTeams(teams);

        if (status) {
            status.textContent =
                "Admin data loaded successfully.";

            status.style.color = "#16865b";
        }

    } catch (error) {
        if (status) {
            status.textContent =
                `Unable to load admin data: ${error.message}`;

            status.style.color = "#dc3545";
        }

        console.error("Admin panel error:", error);
    }
}


function setAdminStatistic(elementId, value) {
    const element = getElement(elementId);

    if (element) {
        element.textContent = value;
    }
}



function renderAdminUsers(users) {
    const container = getElement("admin-users-table");
    if (!container) return;

    if (!users.length) {
        container.innerHTML = "<p>No users found.</p>";
        return;
    }

    container.innerHTML = `
        <div class="hf-admin-table-wrap">
            <table class="hf-admin-table">
                <thead>
                    <tr>
                        <th>User ID</th>
                        <th>Full Name</th>
                        <th>Email</th>
                        <th>Role</th>
                        <th>Created At</th>
                        <th>Actions</th>
                    </tr>
                </thead>

                <tbody>
                    ${users.map(user => `
                        <tr>
                            <td>${escapeHTML(getValue(user, "id", "Id"))}</td>

                            <td>${escapeHTML(
        getValue(user, "fullName", "FullName")
    )}</td>

                            <td>${escapeHTML(
        getValue(user, "email", "Email")
    )}</td>

                            <td>${getStatusBadge(
        getValue(user, "role", "Role") || "Participant"
    )}</td>

                            <td>${escapeHTML(
        getValue(user, "createdAt", "CreatedAt")
            ? new Date(
                getValue(user, "createdAt", "CreatedAt")
            ).toLocaleDateString()
            : "N/A"
    )}</td>

                            <td>
                                <button
                                    type="button"
                                    class="hf-admin-edit-user"
                                    data-user-id="${escapeHTML(
        getValue(user, "id", "Id")
    )}">
                                    Edit
                                </button>

                                <button
                                    type="button"
                                    class="hf-admin-delete-user"
                                    data-user-id="${escapeHTML(
        getValue(user, "id", "Id")
    )}">
                                    Delete
                                </button>
                            </td>
                        </tr>
                    `).join("")}
                </tbody>
            </table>
        </div>
    `;
}




async function editAdminUser(userId) {
    const newName = prompt("Enter updated full name:");
    if (newName === null) return;

    const fullName = newName.trim();

    if (!fullName) {
        alert("Full name cannot be empty.");
        return;
    }

    const newEmail = prompt("Enter updated email address:");
    if (newEmail === null) return;

    const email = newEmail.trim();

    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        alert("Please enter a valid email address.");
        return;
    }

    const newRole = prompt("Enter role: Participant or Admin");
    if (newRole === null) return;

    const role = newRole.trim();

    if (!["Participant", "Admin"].includes(role)) {
        alert("Role must be Participant or Admin.");
        return;
    }

    if (
        Number(userId) === Number(getUserId()) &&
        role !== "Admin"
    ) {
        alert("You cannot remove your own Admin role.");
        return;
    }

    try {
        await apiRequest(
            `${API_BASE}/Admin/users/${userId}`,
            "PUT",
            {
                fullName: fullName,
                email: email,
                role: role
            }
        );

        alert("User updated successfully!");
        await loadAdminPanel();

    } catch (error) {
        alert("Unable to update user: " + error.message);
        console.error("User update error:", error);
    }
}


async function deleteAdminUser(userId) {
    const confirmed = confirm(
        `Are you sure you want to delete User ID ${userId}? This action cannot be undone.`
    );

    if (!confirmed) return;

    try {
        await apiRequest(
            `${API_BASE}/Admin/users/${userId}`,
            "DELETE"
        );

        alert("User deleted successfully!");

        await loadAdminPanel();

    } catch (error) {
        alert("Unable to delete user: " + error.message);
        console.error("Delete user error:", error);
    }
}


async function editAdminHackathon(hackathonId) {
    try {
        // Fetch existing hackathon details
        const hackathons = await apiRequest(
            `${API_BASE}/Admin/hackathons`
        );

        const hackathon = hackathons.find(
            h => Number(h.id ?? h.Id) === Number(hackathonId)
        );

        if (!hackathon) {
            alert("Hackathon not found.");
            return;
        }

        const getDate = value => {
            if (!value) return "";
            return String(value).substring(0, 10);
        };

        // Title
        const title = prompt(
            "Enter hackathon title:",
            hackathon.title ?? hackathon.Title ?? ""
        );
        if (title === null) return;

        // Description
        const description = prompt(
            "Enter description:",
            hackathon.description ?? hackathon.Description ?? ""
        );
        if (description === null) return;

        // Theme
        const theme = prompt(
            "Enter theme:",
            hackathon.theme ?? hackathon.Theme ?? ""
        );
        if (theme === null) return;

        // Dates
        const startDate = prompt(
            "Enter start date (YYYY-MM-DD):",
            getDate(hackathon.startDate ?? hackathon.StartDate)
        );
        if (startDate === null) return;

        const endDate = prompt(
            "Enter end date (YYYY-MM-DD):",
            getDate(hackathon.endDate ?? hackathon.EndDate)
        );
        if (endDate === null) return;

        const registrationDeadline = prompt(
            "Enter registration deadline (YYYY-MM-DD):",
            getDate(
                hackathon.registrationDeadline ??
                hackathon.RegistrationDeadline
            )
        );
        if (registrationDeadline === null) return;

        // Other details
        const location = prompt(
            "Enter location:",
            hackathon.location ?? hackathon.Location ?? ""
        );
        if (location === null) return;

        const mode = prompt(
            "Enter mode (Online or Offline):",
            hackathon.mode ?? hackathon.Mode ?? "Online"
        );
        if (mode === null) return;

        const maxTeamSize = prompt(
            "Enter maximum team size:",
            String(hackathon.maxTeamSize ?? hackathon.MaxTeamSize ?? 4)
        );
        if (maxTeamSize === null) return;

        const status = prompt(
            "Enter status (Upcoming, Ongoing, Completed):",
            hackathon.status ?? hackathon.Status ?? "Upcoming"
        );
        if (status === null) return;

        // Validation
        if (!title.trim() || !description.trim() || !theme.trim()) {
            alert("Title, description and theme are required.");
            return;
        }

        if (
            !Number.isInteger(Number(maxTeamSize)) ||
            Number(maxTeamSize) < 1
        ) {
            alert("Maximum team size must be at least 1.");
            return;
        }

        if (
            !["Online", "Offline"].includes(mode.trim()) ||
            !["Upcoming", "Ongoing", "Completed"].includes(status.trim())
        ) {
            alert("Invalid mode or status.");
            return;
        }

        if (
            !startDate ||
            !endDate ||
            !registrationDeadline ||
            endDate <= startDate ||
            registrationDeadline > startDate
        ) {
            alert("Please enter valid hackathon dates.");
            return;
        }

        // Update API
        await apiRequest(
            `${API_BASE}/Admin/hackathons/${hackathonId}`,
            "PUT",
            {
                title: title.trim(),
                description: description.trim(),
                theme: theme.trim(),
                startDate: startDate,
                endDate: endDate,
                registrationDeadline: registrationDeadline,
                location: location.trim(),
                mode: mode.trim(),
                maxTeamSize: Number(maxTeamSize),
                status: status.trim()
            }
        );

        alert("Hackathon updated successfully!");
        await loadAdminPanel();

    } catch (error) {
        alert("Unable to update hackathon: " + error.message);
        console.error("Hackathon update error:", error);
    }
}


// Admin Hackathon Delete Button
const hackathonTable = getElement("admin-hackathons-table");

if (hackathonTable && !hackathonTable.dataset.deleteListenerAttached) {

    hackathonTable.dataset.deleteListenerAttached = "true";

    hackathonTable.addEventListener("click", event => {

        const button = event.target.closest(
            ".hf-admin-delete-hackathon"
        );

        if (!button) return;

        const hackathonId = button.dataset.deleteHackathon;

        if (!hackathonId || button.disabled) return;

        button.disabled = true;

        deleteAdminHackathon(hackathonId)
            .finally(() => {
                button.disabled = false;
            });

    });
}

async function editAdminTeam(teamId) {
    try {
        const teams = await apiRequest(`${API_BASE}/Admin/teams`);

        const team = teams.find(
            t => Number(t.id ?? t.Id) === Number(teamId)
        );

        if (!team) {
            alert("Team not found.");
            return;
        }

        const teamName = prompt(
            "Enter team name:",
            team.teamName ?? team.TeamName ?? ""
        );
        if (teamName === null) return;

        const description = prompt(
            "Enter team description:",
            team.description ?? team.Description ?? ""
        );
        if (description === null) return;

        const hackathonId = prompt(
            "Enter Hackathon ID:",
            String(team.hackathonId ?? team.HackathonId ?? "")
        );
        if (hackathonId === null) return;

        if (!teamName.trim()) {
            alert("Team name is required.");
            return;
        }

        if (
            !Number.isInteger(Number(hackathonId)) ||
            Number(hackathonId) < 1
        ) {
            alert("Please enter a valid Hackathon ID.");
            return;
        }

        await apiRequest(
            `${API_BASE}/Admin/teams/${teamId}`,
            "PUT",
            {
                teamName: teamName.trim(),
                description: description.trim(),
                hackathonId: Number(hackathonId)
            }
        );

        alert("Team updated successfully!");
        await loadAdminPanel();

    } catch (error) {
        alert("Unable to update team: " + error.message);
        console.error("Team update error:", error);
    }
}


async function deleteAdminTeam(teamId) {
    const confirmed = confirm(
        `Are you sure you want to delete Team ID ${teamId}? This action cannot be undone.`
    );

    if (!confirmed) return;

    try {
        await apiRequest(
            `${API_BASE}/Admin/teams/${teamId}`,
            "DELETE"
        );

        alert("Team deleted successfully!");

        await loadAdminPanel();

    } catch (error) {
        alert("Unable to delete team: " + error.message);
        console.error("Delete team error:", error);
    }
}



async function createAdminHackathon(event) {
    event.preventDefault();

    if (!isLoggedIn() || !isAdminUser()) {
        alert("Only Admin can create a hackathon.");
        return;
    }

    const form = getElement("admin-create-hackathon-form");
    if (!form) return;

    const title = getElement("admin-hackathon-title")?.value.trim();
    const description = getElement("admin-hackathon-description")?.value.trim();
    const theme = getElement("admin-hackathon-theme")?.value.trim();
    const location = getElement("admin-hackathon-location")?.value.trim();
    const mode = getElement("admin-hackathon-mode")?.value;
    const status = getElement("admin-hackathon-status")?.value;
    const startDate = getElement("admin-hackathon-start-date")?.value;
    const endDate = getElement("admin-hackathon-end-date")?.value;
    const registrationDeadline = getElement("admin-hackathon-deadline")?.value;
    const maxTeamSize = Number(
        getElement("admin-hackathon-max-team-size")?.value
    );

    if (
        !title || !description || !theme || !location ||
        !mode || !status || !startDate || !endDate ||
        !registrationDeadline || !maxTeamSize
    ) {
        showMessage(
            "admin-hackathon-create-status",
            "Please complete all hackathon fields.",
            false
        );
        return;
    }

    if (new Date(startDate) >= new Date(endDate)) {
        showMessage(
            "admin-hackathon-create-status",
            "End date must be after start date.",
            false
        );
        return;
    }

    if (new Date(registrationDeadline) > new Date(startDate)) {
        showMessage(
            "admin-hackathon-create-status",
            "Registration deadline cannot be after the start date.",
            false
        );
        return;
    }

    if (maxTeamSize < 1 || maxTeamSize > 100) {
        showMessage(
            "admin-hackathon-create-status",
            "Maximum team size must be between 1 and 100.",
            false
        );
        return;
    }

    const hackathonData = {
        title,
        description,
        theme,
        location,
        mode,
        status,
        startDate,
        endDate,
        registrationDeadline,
        maxTeamSize
    };

    const submitButton = form.querySelector(
        'button[type="submit"]'
    );

    if (submitButton) {
        submitButton.disabled = true;
        submitButton.textContent = "Creating...";
    }

    try {
        const result = await apiRequest(
            `${API_BASE}/Hackathon`,
            "POST",
            hackathonData
        );

        showMessage(
            "admin-hackathon-create-status",
            result.message || "Hackathon created successfully!"
        );

        form.reset();

        await loadAdminPanel();
        await loadHackathons();

    } catch (error) {
        showMessage(
            "admin-hackathon-create-status",
            error.message || "Unable to create hackathon.",
            false
        );

    } finally {
        if (submitButton) {
            submitButton.disabled = false;
            submitButton.textContent = "Create Hackathon";
        }
    }
}

async function deleteAdminHackathon(hackathonId) {
    if (!isLoggedIn() || !isAdminUser()) {
        alert("Only Admin can delete a hackathon.");
        return;
    }

    const confirmed = confirm(
        `Are you sure you want to delete hackathon ID ${hackathonId}?`
    );

    if (!confirmed) return;

    try {
        await apiRequest(
            `${API_BASE}/Hackathon/${hackathonId}`,
            "DELETE"
        );

        alert("Hackathon deleted successfully!");

        await loadAdminPanel();
        await loadHackathons();

    } catch (error) {
        alert("Unable to delete hackathon: " + error.message);
        console.error("Delete hackathon error:", error);
    }
}

function renderAdminHackathons(hackathons) {
    const container = getElement("admin-hackathons-table");
    if (!container) return;

    container.innerHTML = `
        <div class="admin-create-hackathon">
            <h3>Create New Hackathon</h3>

            <form id="admin-create-hackathon-form">

                <div class="form-group">
                    <label for="admin-hackathon-title">Hackathon Title</label>
                    <input type="text" id="admin-hackathon-title"
                        placeholder="Enter hackathon title"
                        maxlength="150" required>
                </div>

                <div class="form-group">
                    <label for="admin-hackathon-description">Description</label>
                    <textarea id="admin-hackathon-description"
                        placeholder="Describe the hackathon"
                        rows="3" required></textarea>
                </div>

                <div class="form-group">
                    <label for="admin-hackathon-theme">Theme</label>
                    <input type="text" id="admin-hackathon-theme"
                        placeholder="e.g. Innovation and Technology" required>
                </div>

                <div class="form-group">
                    <label for="admin-hackathon-location">Location</label>
                    <input type="text" id="admin-hackathon-location"
                        placeholder="Enter location" required>
                </div>

                <div class="form-group">
                    <label for="admin-hackathon-mode">Mode</label>
                    <select id="admin-hackathon-mode" required>
                        <option value="">Select Mode</option>
                        <option value="Online">Online</option>
                        <option value="Offline">Offline</option>
                        <option value="Hybrid">Hybrid</option>
                    </select>
                </div>

                <div class="form-group">
                    <label for="admin-hackathon-status">Status</label>
                    <select id="admin-hackathon-status" required>
                        <option value="Upcoming">Upcoming</option>
                        <option value="Ongoing">Ongoing</option>
                        <option value="Completed">Completed</option>
                        <option value="Cancelled">Cancelled</option>
                    </select>
                </div>

                <div class="form-group">
                    <label for="admin-hackathon-start-date">Start Date</label>
                    <input type="date" id="admin-hackathon-start-date" required>
                </div>

                <div class="form-group">
                    <label for="admin-hackathon-end-date">End Date</label>
                    <input type="date" id="admin-hackathon-end-date" required>
                </div>

                <div class="form-group">
                    <label for="admin-hackathon-deadline">Registration Deadline</label>
                    <input type="date" id="admin-hackathon-deadline" required>
                </div>

                <div class="form-group">
                    <label for="admin-hackathon-max-team-size">Maximum Team Size</label>
                    <input type="number" id="admin-hackathon-max-team-size"
                        min="1" max="100" value="4" required>
                </div>

                <button type="submit" class="btn btn-primary">
                    Create Hackathon
                </button>

                <p id="admin-hackathon-create-status" role="status"></p>
            </form>
        </div>

        <hr>

        <h3>Existing Hackathons</h3>

        ${hackathons.length
            ? `
                <div class="hf-admin-table-wrap">
                    <table class="hf-admin-table">
                        <thead>
                            <tr>
                                <th>ID</th>
                                <th>Title</th>
                                <th>Location</th>
                                <th>Mode</th>
                                <th>Status</th>
                                <th>Actions</th>
                            </tr>
                        </thead>

                        <tbody>
                            ${hackathons.map(hackathon => `
                                <tr>
                                    <td>${escapeHTML(
                                        getValue(hackathon, "id", "Id")
                                    )}</td>

                                    <td>${escapeHTML(
                                        getValue(hackathon, "title", "Title") || "Hackathon"
                                    )}</td>

                                    <td>${escapeHTML(
                                        getValue(hackathon, "location", "Location") || "N/A"
                                    )}</td>

                                    <td>${escapeHTML(
                                        getValue(hackathon, "mode", "Mode") || "N/A"
                                    )}</td>

                                    <td>${getStatusBadge(
                                        getValue(hackathon, "status", "Status") || "Upcoming"
                                    )}</td>

                                    <td>
    <button
        type="button"
        class="btn btn-primary hf-admin-edit-hackathon"
        data-hackathon-id="${Number(
            getValue(hackathon, "id", "Id")
        )}">
        Edit
    </button>

    <button
        type="button"
        class="btn btn-danger hf-admin-delete-hackathon"
        data-delete-hackathon="${Number(
            getValue(hackathon, "id", "Id")
        )}">
        Delete
    </button>
</td>
                                </tr>
                            `).join("")}
                        </tbody>
                    </table>
                </div>
            `
            : "<p>No hackathons found yet.</p>"
        }
    `;
}

// Admin Hackathon Edit Button
const editHackathonTable = getElement("admin-hackathons-table");

if (
    editHackathonTable &&
    !editHackathonTable.dataset.editListenerAttached
) {
    editHackathonTable.dataset.editListenerAttached = "true";

    editHackathonTable.addEventListener("click", event => {
        const button = event.target.closest(
            ".hf-admin-edit-hackathon"
        );

        if (!button) return;

        const hackathonId = button.dataset.hackathonId;

        if (!hackathonId || button.disabled) return;

        button.disabled = true;

        editAdminHackathon(hackathonId)
            .finally(() => {
                button.disabled = false;
            });
    });
}



function renderAdminTeams(teams) {
    const container = getElement("admin-teams-table");
    if (!container) return;

    if (!teams.length) {
        container.innerHTML = "<p>No teams found.</p>";
        return;
    }

    container.innerHTML = `
        <div class="hf-admin-table-wrap">
            <table class="hf-admin-table">
                <thead>
                    <tr>
                        <th>Team ID</th>
                        <th>Team Name</th>
                        <th>Hackathon ID</th>
                        <th>Leader ID</th>
                        <th>Created At</th>
                        <th>Actions</th>
                    </tr>
                </thead>

                <tbody>
                    ${teams.map(team => `
                        <tr>
                            <td>${escapeHTML(
        getValue(team, "id", "Id")
    )}</td>

                            <td>${escapeHTML(
        getValue(team, "teamName", "TeamName")
    )}</td>

                            <td>${escapeHTML(
        getValue(team, "hackathonId", "HackathonId")
    )}</td>

                            <td>${escapeHTML(
        getValue(team, "leaderId", "LeaderId")
    )}</td>

                            <td>${escapeHTML(
        getValue(team, "createdAt", "CreatedAt")
            ? new Date(
                getValue(team, "createdAt", "CreatedAt")
            ).toLocaleDateString()
            : "N/A"
    )}</td>

                            <td>
                                <button
                                    type="button"
                                    class="hf-admin-edit-team"
                                    data-team-id="${escapeHTML(
        getValue(team, "id", "Id")
    )}">
                                    Edit
                                </button>

                                <button
                                    type="button"
                                    class="hf-admin-delete-team"
                                    data-team-id="${escapeHTML(
        getValue(team, "id", "Id")
    )}">
                                    Delete
                                </button>
                            </td>
                        </tr>
                    `).join("")}
                </tbody>
            </table>
        </div>
    `;
}



// ==========================================
// INSTITUTION ADMIN DASHBOARD
// ==========================================

async function loadInstitutionDashboard() {

    if (!isLoggedIn() || !isInstitutionAdminUser()) {
        updateAdminNavigation();
        return;
    }

    const status = getElement("institution-dashboard-status");
    const table = getElement("institution-students-table");

    if (status) {
        status.textContent = "Loading institution students...";
        status.style.color = "#64748b";
    }

    if (table) {
        table.innerHTML = "<p>Loading students...</p>";
    }

    try {
        const result = await apiRequest(
            `${API_BASE}/Institution/students`
        );

        const institutionId = getValue(
            result,
            "institutionId",
            "InstitutionId"
        );

        const students = getArray(result, [
            "students",
            "Students",
            "data",
            "items"
        ]);

        const totalStudents = students.length;

        const verifiedStudents = students.filter(student =>
            Boolean(
                getValue(
                    student,
                    "isInstitutionVerified",
                    "IsInstitutionVerified"
                )
            )
        ).length;

        const pendingStudents =
            totalStudents - verifiedStudents;

        // Update summary cards
        setAdminStatistic(
            "institution-admin-id",
            institutionId ?? "-"
        );

        setAdminStatistic(
            "institution-total-students",
            totalStudents
        );

        setAdminStatistic(
            "institution-verified-students",
            verifiedStudents
        );

        setAdminStatistic(
            "institution-pending-students",
            pendingStudents
        );

        // No students found
        if (!students.length) {

            if (table) {
                table.innerHTML = `
                    <div class="feature-card">
                        <h3>No Students Found</h3>
                        <p>
                            No participant accounts are currently
                            linked to your institution.
                        </p>
                    </div>
                `;
            }

            if (status) {
                status.textContent =
                    "Institution dashboard loaded. No students found.";

                status.style.color = "#16865b";
            }

            return;
        }

        // Render students table
        if (table) {

            table.innerHTML = `
                <table class="hf-admin-table">

                    <thead>
                        <tr>
                            <th>Student ID</th>
                            <th>Full Name</th>
                            <th>Email</th>
                            <th>Email Verification</th>
                            <th>Institution Verification</th>
                            <th>Action</th>
                        </tr>
                    </thead>

                    <tbody>

                        ${students.map(student => {

                const studentId = getValue(
                    student,
                    "id",
                    "Id",
                    "userId",
                    "UserId"
                );

                const name = getValue(
                    student,
                    "fullName",
                    "FullName"
                ) || "Student";

                const email = getValue(
                    student,
                    "email",
                    "Email"
                ) || "Not available";

                const emailVerified = Boolean(
                    getValue(
                        student,
                        "isEmailVerified",
                        "IsEmailVerified"
                    )
                );

                const institutionVerified = Boolean(
                    getValue(
                        student,
                        "isInstitutionVerified",
                        "IsInstitutionVerified"
                    )
                );

                return `
                                <tr>

                                    <td>
                                        ${escapeHTML(studentId)}
                                    </td>

                                    <td>
                                        <strong>
                                            ${escapeHTML(name)}
                                        </strong>
                                    </td>

                                    <td>
                                        ${escapeHTML(email)}
                                    </td>

                                    <td>
                                        ${emailVerified
                        ? getStatusBadge("Verified")
                        : getStatusBadge("Pending")}
                                    </td>

                                    <td>
                                        ${institutionVerified
                        ? getStatusBadge("Verified")
                        : getStatusBadge("Pending")}
                                    </td>

                                    <td>

                                        <button
                                            type="button"
                                            class="btn ${institutionVerified
                        ? "btn-secondary"
                        : "btn-primary"} toggle-institution-verification"

                                            data-user-id="${escapeHTML(studentId)}"

                                            data-verified="${institutionVerified}"

                                        >
                                            ${institutionVerified
                        ? "Unverify"
                        : "Verify"}
                                        </button>

                                    </td>

                                </tr>
                            `;

            }).join("")}

                    </tbody>

                </table>
            `;
        }

        if (status) {
            status.textContent =
                "Institution students loaded successfully!";

            status.style.color = "#16865b";
        }

    } catch (error) {

        console.error(
            "Institution dashboard error:",
            error
        );

        if (table) {
            table.innerHTML = `
                <div class="feature-card">
                    <p>
                        Unable to load students:
                        ${escapeHTML(error.message)}
                    </p>
                </div>
            `;
        }

        if (status) {
            status.textContent = error.message;
            status.style.color = "#dc3545";
        }
    }
}


// ==========================================
// VERIFY / UNVERIFY STUDENT
// ==========================================

async function setStudentInstitutionVerification(
    userId,
    isVerified
) {

    if (!isLoggedIn() || !isInstitutionAdminUser()) {
        alert("Institution Admin access required.");
        return;
    }

    if (!userId) {
        alert("Invalid student ID.");
        return;
    }

    try {

        const result = await apiRequest(
            `${API_BASE}/Institution/students/${userId}/verification`,
            "PUT",
            {
                isVerified: Boolean(isVerified)
            }
        );

        showMessage(
            "institution-dashboard-status",
            result.message ||
            (
                isVerified
                    ? "Student verified successfully!"
                    : "Student verification removed successfully!"
            )
        );

        await loadInstitutionDashboard();

    } catch (error) {

        showMessage(
            "institution-dashboard-status",
            error.message,
            false
        );
    }
}

// ==========================================
// REAL-TIME CHAT - SIGNALR
// SINGLE IMPLEMENTATION ONLY
// ==========================================

function setChatConnectionState(isConnected, label = null) {
    const sendButton = getElement("chat-send-button");
    const messageInput = getElement("chat-message-input");

    if (sendButton) {
        sendButton.disabled = !isConnected;
    }

    if (messageInput) {
        messageInput.disabled = !isConnected;
    }

    if (label) {
        showMessage(
            "chat-status",
            label,
            isConnected
        );
    }
}

// Load available teams in chat dropdown

async function loadChatTeams() {
    if (!requireLogin()) return;

    const select = getElement("chat-team-select");
    if (!select) return;

    try {
        const result = await apiRequest(
            `${API_BASE}/Team`
        );

        const teams = getArray(result, [
            "teams",
            "Teams",
            "data",
            "items"
        ]);

        const previousValue = select.value;

        select.innerHTML =
            `<option value="">Select your team</option>`;

        teams.forEach(team => {
            const id = getValue(team, "id", "Id");

            const name =
                getValue(team, "teamName", "TeamName") ||
                `Team ${id}`;

            const option = document.createElement("option");

            option.value = id;
            option.textContent = name;

            select.appendChild(option);
        });

        if (previousValue) {
            select.value = previousValue;
        }

    } catch (error) {
        console.error("Could not load chat teams:", error);

        showMessage(
            "chat-status",
            error.message,
            false
        );
    }
}

// Connect to selected team

async function connectToTeamChat() {
    if (!requireLogin()) return;

    const teamSelect = getElement("chat-team-select");
    const connectButton = getElement("connect-chat-btn");
    const messagesContainer = getElement("chat-messages");

    const teamId = Number(teamSelect?.value);

    if (!teamId) {
        showMessage(
            "chat-status",
            "Please select a team first.",
            false
        );
        return;
    }

    if (typeof signalR === "undefined") {
        showMessage(
            "chat-status",
            "SignalR library is missing. Check index.html.",
            false
        );
        return;
    }

    if (connectButton) {
        connectButton.disabled = true;
        connectButton.textContent = "Connecting...";
    }

    setChatConnectionState(
        false,
        "Connecting to team chat..."
    );

    try {
        // Stop previous connection before creating a new one.
        if (chatConnection) {
            const oldConnection = chatConnection;

            chatConnection = null;

            await oldConnection.stop();
        }

        selectedChatTeamId = teamId;
        sendingChatMessage = false;

        if (messagesContainer) {
            messagesContainer.innerHTML = `
                <div class="chat-system-message">
                    Connecting to team chat...
                </div>
            `;
        }

        const connection =
            new signalR.HubConnectionBuilder()
                .withUrl(HUB_URL, {
                    accessTokenFactory: () =>
                        sessionStorage.getItem("hackForgeToken") || ""
                })
                .withAutomaticReconnect()
                .build();

        chatConnection = connection;

        // Only one ReceiveMessage handler is registered.
        connection.off("ReceiveMessage");

        connection.on("ReceiveMessage", message => {
            if (chatConnection !== connection) return;

            if (
                Number(message.teamId) !==
                Number(selectedChatTeamId)
            ) {
                return;
            }

            displayChatMessage(message);
        });

        // Reconnecting state.
        connection.onreconnecting(() => {
            if (chatConnection !== connection) return;

            setChatConnectionState(
                false,
                "Connection lost. Reconnecting..."
            );
        });

        // Rejoin the group after automatic reconnection.
        connection.onreconnected(async () => {
            if (chatConnection !== connection) return;

            try {
                await connection.invoke(
                    "JoinTeamChat",
                    selectedChatTeamId
                );

                setChatConnectionState(
                    true,
                    "Reconnected successfully!"
                );

            } catch (error) {
                setChatConnectionState(
                    false,
                    error.message
                );
            }
        });

        // Connection closed.
        connection.onclose(() => {
            if (chatConnection !== connection) return;

            setChatConnectionState(
                false,
                "Chat disconnected. Please reconnect."
            );

            if (connectButton) {
                connectButton.disabled = false;
                connectButton.textContent = "Connect to Chat";
            }
        });

        await connection.start();

        await connection.invoke(
            "JoinTeamChat",
            teamId
        );

        if (messagesContainer) {
            messagesContainer.innerHTML = `
                <div class="chat-system-message">
                    Connected! You can now send messages.
                </div>
            `;
        }

        if (connectButton) {
            connectButton.disabled = false;
            connectButton.textContent = "Connected";
        }

        setChatConnectionState(
            true,
            "Connected to team chat successfully!"
        );

    } catch (error) {
        console.error(
            "Team chat connection error:",
            error
        );

        if (chatConnection) {
            const failedConnection = chatConnection;

            chatConnection = null;

            try {
                await failedConnection.stop();
            } catch { }
        }

        selectedChatTeamId = null;

        if (connectButton) {
            connectButton.disabled = false;
            connectButton.textContent = "Connect to Chat";
        }

        setChatConnectionState(
            false,
            error.message
        );
    }
}

// Display incoming messages safely.

function displayChatMessage(message) {
    const container = getElement("chat-messages");
    if (!container) return;

    const placeholder =
        container.querySelector(".chat-system-message");

    if (placeholder) {
        placeholder.remove();
    }

    const currentUserId = Number(getUserId());
    const senderId = Number(message.userId);

    const isOwnMessage = currentUserId === senderId;

    const messageElement = document.createElement("div");

    messageElement.className = isOwnMessage
        ? "chat-message own-message"
        : "chat-message other-message";

    const sender = document.createElement("strong");

    sender.textContent = isOwnMessage
        ? "You"
        : message.senderName || "Team Member";

    const content = document.createElement("p");

    content.textContent = message.message || "";

    const timestamp = document.createElement("small");

    timestamp.textContent = message.sentAt
        ? new Date(message.sentAt).toLocaleTimeString()
        : "Just now";

    messageElement.appendChild(sender);
    messageElement.appendChild(content);
    messageElement.appendChild(timestamp);

    container.appendChild(messageElement);

    container.scrollTop = container.scrollHeight;
}

// Send one message only.

async function sendTeamChatMessage(event) {
    event.preventDefault();

    // Prevent rapid double-click or repeated form submission.
    if (sendingChatMessage) return;

    const input = getElement("chat-message-input");
    const sendButton = getElement("chat-send-button");

    const message = input?.value.trim();

    if (!message) {
        showMessage(
            "chat-status",
            "Please enter a message.",
            false
        );
        return;
    }

    if (
        !chatConnection ||
        typeof signalR === "undefined" ||
        chatConnection.state !== signalR.HubConnectionState.Connected ||
        !selectedChatTeamId
    ) {
        setChatConnectionState(
            false,
            "Connect to a team chat first."
        );
        return;
    }

    sendingChatMessage = true;

    if (sendButton) {
        sendButton.disabled = true;
    }

    try {
        await chatConnection.invoke(
            "SendMessage",
            selectedChatTeamId,
            message
        );

        input.value = "";
        input.focus();

    } catch (error) {
        showMessage(
            "chat-status",
            error.message,
            false
        );

    } finally {
        sendingChatMessage = false;

        const connected =
            chatConnection &&
            typeof signalR !== "undefined" &&
            chatConnection.state ===
            signalR.HubConnectionState.Connected;

        if (sendButton) {
            sendButton.disabled = !connected;
        }
    }
}

// ==========================================
// EVENT LISTENERS
// Register only once during initialization.
// ==========================================

function setupEventListeners() {
    getElement("register-form")?.addEventListener(
        "submit",
        registerUser
    );

    getElement("login-form")?.addEventListener(
        "submit",
        loginUser
    );

    getElement("create-team-form")?.addEventListener(
        "submit",
        createTeam
    );

    getElement("profile-form")?.addEventListener(
        "submit",
        updateUserProfile
    );

    getElement("logout-button")?.addEventListener(
        "click",
        logoutUser
    );

    getElement("refresh-hackathons")?.addEventListener(
        "click",
        loadHackathons
    );

    getElement("refresh-teams")?.addEventListener(
        "click",
        loadTeams
    );

    getElement("refresh-leaderboard")?.addEventListener(
        "click",
        loadLeaderboard
    );

    getElement("refresh-dashboard")?.addEventListener(
        "click",
        loadDashboard
    );

    getElement("refresh-profile")?.addEventListener(
        "click",
        loadUserProfile
    );

    getElement("refresh-notifications")?.addEventListener(
        "click",
        loadNotifications
    );

    getElement("refresh-admin")?.addEventListener(
        "click",
        loadAdminPanel
    );
    getElement("admin-hackathons-table")?.addEventListener(
        "submit",
        event => {
            if (event.target.id === "admin-create-hackathon-form") {
                createAdminHackathon(event);
            }
        }
    );

    getElement("find-recommendations")?.addEventListener(
        "click",
        loadTeamRecommendations
    );

    getElement("connect-chat-btn")?.addEventListener(
        "click",
        connectToTeamChat
    );

    getElement("team-chat-form")?.addEventListener(
        "submit",
        sendTeamChatMessage
    );

    // Hackathon registration - delegated listener.
    getElement("hackathon-container")?.addEventListener(
        "click",
        event => {
            const button = event.target.closest(
                ".register-hackathon-btn"
            );

            if (!button || button.disabled) return;

            registerForHackathon(
                button.dataset.hackathonId
            );
        }
    );

    // Team actions - delegated listener.
    getElement("available-teams")?.addEventListener(
        "click",
        event => {
            const joinButton = event.target.closest(
                ".join-team-btn"
            );

            if (joinButton) {
                joinTeam(joinButton.dataset.teamId);
                return;
            }

            const membersButton = event.target.closest(
                ".view-team-members-btn"
            );

            if (membersButton) {
                loadTeamMembers(
                    membersButton.dataset.teamId
                );
            }
        }
    );

    // Notification actions - delegated listener.
    getElement("notification-container")?.addEventListener(
        "click",
        event => {
            const readButton = event.target.closest(
                ".mark-notification-read"
            );

            if (readButton) {
                markNotificationRead(
                    readButton.dataset.notificationId
                );
                return;
            }

            const deleteButton = event.target.closest(
                ".delete-notification"
            );

            if (deleteButton) {
                deleteNotification(
                    deleteButton.dataset.notificationId
                );
            }
        }
    );

    getElement("admin-sidebar-item")?.addEventListener(
        "click",
        () => {
            if (isAdminUser()) {
                loadAdminPanel();
            }
        }
    );


    // Admin User Edit Button
    getElement("admin-users-table")?.addEventListener(
        "click",
        event => {
            const button = event.target.closest(
                ".hf-admin-edit-user"
            );

            if (!button) return;

            const userId = button.dataset.userId;

            editAdminUser(userId);
        }
    );


    // Admin User Delete Button
    getElement("admin-users-table")?.addEventListener(
        "click",
        event => {
            const button = event.target.closest(
                ".hf-admin-delete-user"
            );

            if (!button) return;

            const userId = button.dataset.userId;

            deleteAdminUser(userId);
        }
    );

  // Admin Hackathon Delete Button
getElement("admin-hackathons-table")?.addEventListener(
    "click",
    event => {
        const button = event.target.closest(
            ".hf-admin-delete-hackathon"
        );

        if (!button) return;

        const hackathonId = button.dataset.deleteHackathon;

        console.log("Hackathon ID:", hackathonId);

        if (!hackathonId || hackathonId === "undefined") {
            alert("Hackathon ID not found!");
            return;
        }

        deleteAdminHackathon(hackathonId);
    }
);


    // Admin Hackathon Delete Button
getElement("admin-hackathons-table")?.addEventListener(
    "click",
    event => {
        const button = event.target.closest(
            ".hf-admin-delete-hackathon"
        );

        if (!button) return;

        const hackathonId = button.dataset.deleteHackathon;

        if (!hackathonId || button.disabled) return;

        button.disabled = true;

        deleteAdminHackathon(hackathonId)
            .finally(() => {
                button.disabled = false;
            });
    }
);


    // Admin Team Edit Button
    getElement("admin-teams-table")?.addEventListener(
        "click",
        event => {
            const button = event.target.closest(
                ".hf-admin-edit-team"
            );

            if (!button) return;

            const teamId = button.dataset.teamId;

            editAdminTeam(teamId);
        }
    );


    // Admin Team Delete Button
    getElement("admin-teams-table")?.addEventListener(
        "click",
        event => {
            const button = event.target.closest(
                ".hf-admin-delete-team"
            );

            if (!button) return;

            const teamId = button.dataset.teamId;

            deleteAdminTeam(teamId);
        }
    );


    // ==========================================
    // INSTITUTION ADMIN EVENT LISTENERS
    // ==========================================

    // Institution Dashboard navigation
    getElement("institution-sidebar-item")?.addEventListener(
        "click",
        () => {
            if (isInstitutionAdminUser()) {
                loadInstitutionDashboard();
            }
        }
    );

    // Refresh institution students
    getElement("refresh-institution-dashboard")?.addEventListener(
        "click",
        loadInstitutionDashboard
    );

    // Verify / Unverify student buttons
    getElement("institution-students-table")?.addEventListener(
        "click",
        event => {
            const button = event.target.closest(
                ".toggle-institution-verification"
            );

            if (!button) return;

            const userId = button.dataset.userId;

            const currentlyVerified =
                button.dataset.verified === "true";

            setStudentInstitutionVerification(
                userId,
                !currentlyVerified
            );
        }
    );

}


// ==========================================
// RESTORE LOGIN SESSION
// ==========================================

function restoreLoginSession() {
    if (!isLoggedIn()) {
        sessionStorage.removeItem("hackForgeToken");

        localStorage.removeItem("hackForgeUserId");
        localStorage.removeItem("hackForgeUserName");
        localStorage.removeItem("hackForgeUserEmail");
        localStorage.removeItem("hackForgeUserRole");

        showPublicSite();

        return false;
    }

    showPrivateApp();
    updateAdminNavigation();

    return true;
}

// ==========================================
// INITIAL PAGE LOAD
// ==========================================

async function initializeHackForge() {
    console.log("HackForge frontend initialized.");

    await loadApprovedInstitutions();

    // Attach all frontend event listeners once.
    setupEventListeners();

    const loggedIn = restoreLoginSession();

    // Do not call private APIs before login.
    if (!loggedIn) {
        console.log(
            "Public landing page displayed. Login required."
        );

        setChatConnectionState(false);

        return;
    }

    // Load the private application data.
    await Promise.allSettled([
        loadDashboard(),
        loadHackathons(),
        loadTeams(),
        loadLeaderboard(),
        loadUserProfile(),
        loadNotifications(),
        loadChatTeams()
    ]);

    if (isAdminUser()) {
        await loadAdminPanel();
    }

    if (isInstitutionAdminUser()) {
        await loadInstitutionDashboard();
    }

    console.log("HackForge loading completed.");
}

// ==========================================
// START APPLICATION
// ==========================================

if (document.readyState === "loading") {
    document.addEventListener(
        "DOMContentLoaded",
        initializeHackForge,
        { once: true }
    );
} else {
    initializeHackForge();
}

// ==========================================
// END OF HACKFORGE SCRIPT
// ==========================================
