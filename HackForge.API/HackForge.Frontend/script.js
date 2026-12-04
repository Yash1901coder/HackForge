// ==========================================
// HACKFORGE - COMPLETE PREMIUM FRONTEND SCRIPT
// Login, Registration, Hackathons, Team Matching,
// Team Management, Leaderboard, Dashboard,
// Analytics, Notifications and My Profile
// ==========================================

const API_BASE = "https://localhost:7167/api";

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
        element.style.color = success ? "#36d399" : "#ff6b6b";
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

async function apiRequest(url, method = "GET", body = null) {
    const options = {
        method,
        headers: {
            "Content-Type": "application/json",
            "Accept": "application/json"
        }
    };

    if (body !== null) {
        options.body = JSON.stringify(body);
    }

    // Send the signed JWT on protected API requests. Keep login/register public.
    const isAuthRequest = /\/Auth\/(login|register)(\?|$)/i.test(url);
    const token = sessionStorage.getItem("hackForgeToken");

    if (token && !isAuthRequest) {
        options.headers.Authorization = `Bearer ${token}`;
    }

    const response = await fetch(url, options);

    let data = {};

    try {
        const responseText = await response.text();
        data = responseText ? JSON.parse(responseText) : {};
    } catch {
        data = {};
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

// ==========================================
// PREMIUM BADGE HELPERS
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

    return `
        <span class="hf-badge ${badge[1]}">
            ${escapeHTML(badge[0])}
        </span>
    `;
}

function getSkillBadge(level) {
    const value = String(level || "Beginner").toLowerCase();

    const classes = {
        advanced: "skill-advanced",
        intermediate: "skill-intermediate",
        beginner: "skill-beginner"
    };

    return `
        <span class="hf-badge ${classes[value] || "badge-default"}">
            ${escapeHTML(level || "Beginner")}
        </span>
    `;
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

    return `
        <span class="hf-badge ${className}">
            ${label} · ${percentage}%
        </span>
    `;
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
        return skills
            .split(",")
            .map(skill => skill.trim())
            .filter(Boolean);
    }

    return [];
}

function renderSkillChips(skills) {
    const list = normalizeSkills(skills);

    if (!list.length) {
        return `<span class="skill-empty">No skills added</span>`;
    }

    return list.map(skill => `
        <span class="hf-skill-chip">
            ${escapeHTML(skill)}
        </span>
    `).join("");
}

function getLeaderboardRankBadge(index) {
    const rank = index + 1;

    if (rank === 1) {
        return `<span class="leaderboard-rank-badge rank-gold">🥇 #1</span>`;
    }

    if (rank === 2) {
        return `<span class="leaderboard-rank-badge rank-silver">🥈 #2</span>`;
    }

    if (rank === 3) {
        return `<span class="leaderboard-rank-badge rank-bronze">🥉 #3</span>`;
    }

    return `
        <span class="leaderboard-rank-badge">
            #${rank}
        </span>
    `;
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
// AUTHENTICATION - REGISTER
// ==========================================

async function registerUser(event) {
    event.preventDefault();

    const fullName = getElement("register-name")?.value.trim();
    const email = getElement("register-email")?.value.trim();
    const password = getElement("register-password")?.value;

    if (!fullName || !email || !password) {
        showMessage(
            "register-message",
            "Please fill in all fields.",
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
                password
            }
        );

        showMessage(
            "register-message",
            result.message || "Account created successfully!"
        );

        getElement("register-form")?.reset();

        await loadDashboard();

    } catch (error) {
        showMessage("register-message", error.message, false);
    }
}

// ==========================================
// AUTHENTICATION - LOGIN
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
            {
                email,
                password
            }
        );

        if (result.userId == null) {
            throw new Error(
                "Login response did not contain a user ID."
            );
        }

        if (!result.token) {
            throw new Error(
                "Login succeeded but the API did not return a JWT token. Check AuthController token generation."
            );
        }

        // Store the token for this browser session.
        sessionStorage.setItem("hackForgeToken", result.token);

        localStorage.setItem("hackForgeUserId", result.userId);
        localStorage.setItem("hackForgeUserName", result.fullName || "");
        localStorage.setItem("hackForgeUserEmail", result.email || email);
        localStorage.setItem("hackForgeUserRole", result.role || "Participant");

        updateAdminNavigation();

        showMessage(
            "login-message",
            result.message || "Login successful!"
        );

        await Promise.all([
            loadUserProfile(),
            loadNotifications(),
            loadDashboard(),
            loadHackathons(),
            loadTeams(),
            loadLeaderboard()
        ]);

        if (isAdminUser()) {
            await loadAdminPanel();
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
    const container = getElement("hackathon-container");

    if (!container) return;

    container.innerHTML = "<p>Loading hackathons...</p>";

    try {
        const result = await apiRequest(
            `${API_BASE}/Hackathon?page=1&pageSize=50`
        );

        const hackathons = getHackathonArray(result);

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

        let registeredIds = [];
        const userId = getUserId();

        if (userId) {
            try {
                const registrationResult = await apiRequest(
                    `${API_BASE}/HackathonRegistration/user/${userId}`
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
                    "Could not load registration status:",
                    error.message
                );
            }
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

                    <p>
                        ${escapeHTML(
                getValue(hackathon, "description", "Description") || ""
            )}
                    </p>

                    <div class="hackathon-details">

                        <p>
                            <strong>Theme:</strong>
                            ${escapeHTML(
                getValue(hackathon, "theme", "Theme") ||
                "Not specified"
            )}
                        </p>

                        <p>
                            <strong>Location:</strong>
                            ${escapeHTML(
                getValue(hackathon, "location", "Location") ||
                "Not specified"
            )}
                        </p>

                        <p>
                            <strong>Mode:</strong>
                            ${escapeHTML(mode)}
                        </p>

                    </div>

                    <div class="hackathon-card-footer">
                        ${registered
                    ? getStatusBadge("Registered")
                    : getStatusBadge(status)
                }

                        <button
                            type="button"
                            class="register-hackathon-btn"
                            data-hackathon-id="${escapeHTML(id)}"
                            ${registered ? "disabled" : ""}
                        >
                            ${registered ? "Already Registered" : "Register Now"}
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
            <p>
                Unable to load hackathons:
                ${escapeHTML(error.message)}
            </p>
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

        select.innerHTML = `
            <option value="">Select a Hackathon</option>
        `;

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
        select.innerHTML = `
            <option value="">Unable to load hackathons</option>
        `;

        console.error("Hackathon options error:", error);
    }
}

// ==========================================
// HACKATHON REGISTRATION
// ==========================================

async function registerForHackathon(hackathonId) {
    const userId = getUserId();

    if (!userId) {
        alert("Please login before registering for a hackathon.");
        location.hash = "login";
        return;
    }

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

        alert(
            result.message ||
            "Successfully registered for the hackathon!"
        );

        await Promise.all([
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
    const container = getElement("available-teams");

    if (!container) return;

    container.innerHTML = "<p>Loading teams...</p>";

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
            const name = getValue(team, "teamName", "TeamName") || "Team";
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

                    <h3>🚀 ${escapeHTML(name)}</h3>

                    <p>${escapeHTML(description)}</p>

                    <p>
                        <strong>Team ID:</strong>
                        ${escapeHTML(id)}
                    </p>

                    <p>
                        <strong>Hackathon ID:</strong>
                        ${escapeHTML(hackathonId)}
                    </p>

                    <p>
                        <strong>Leader ID:</strong>
                        ${escapeHTML(leaderId)}
                    </p>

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

// ==========================================
// CREATE TEAM
// ==========================================

async function createTeam(event) {
    event.preventDefault();

    const userId = getUserId();

    if (!userId) {
        showMessage(
            "create-team-status",
            "Please login before creating a team.",
            false
        );
        return;
    }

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

        await Promise.all([
            loadTeams(),
            loadLeaderboard(),
            loadDashboard()
        ]);

    } catch (error) {
        showMessage("create-team-status", error.message, false);
    }
}

// ==========================================
// JOIN TEAM
// ==========================================

async function joinTeam(teamId) {
    const userId = getUserId();

    if (!userId) {
        alert("Please login before joining a team.");
        location.hash = "login";
        return;
    }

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

        await Promise.all([
            loadTeams(),
            loadLeaderboard(),
            loadUserProfile(),
            loadDashboard()
        ]);

    } catch (error) {
        alert(error.message);
    }
}

// ==========================================
// VIEW TEAM MEMBERS
// ==========================================

async function loadTeamMembers(teamId) {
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

        container.innerHTML = `
            <div class="feature-card">

                <h3>👥 Team Members</h3>

                <div class="team-member-list">

                    ${members.map(member => {
            const name = getValue(
                member,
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

            return `
                            <div class="team-member-item">

                                <span class="member-avatar">
                                    ${escapeHTML(getInitials(name))}
                                </span>

                                <div>
                                    <strong>${escapeHTML(name)}</strong>
                                    <p>User ID: ${escapeHTML(memberId)}</p>
                                </div>

                            </div>
                        `;
        }).join("")}

                </div>

            </div>
        `;

    } catch (error) {
        container.innerHTML = `
            <p>Unable to load members: ${escapeHTML(error.message)}</p>
        `;
    }
}
// ==========================================
// TEAM MATCHING / RECOMMENDATIONS
// ==========================================

async function loadTeamRecommendations() {
    const container = getElement("team-recommendations");

    if (!container) return;

    const userId = getUserId();

    if (!userId) {
        container.innerHTML = `
            <div class="feature-card">
                <p>Please login to find recommended teammates.</p>
            </div>
        `;
        return;
    }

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

            const email = getValue(
                person,
                "email",
                "Email"
            ) || "";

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
                getValue(
                    person,
                    "sharedSkills",
                    "SharedSkills"
                )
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
    const container = getElement("leaderboard-container");

    if (!container) return;

    container.innerHTML = `
        <tr>
            <td colspan="5">Loading leaderboard...</td>
        </tr>
    `;

    try {
        const result = await apiRequest(
            `${API_BASE}/Team`
        );

        const teams = getArray(result, [
            "teams",
            "Teams",
            "data"
        ]);

        if (!teams.length) {
            container.innerHTML = `
                <tr>
                    <td colspan="5">No teams available.</td>
                </tr>
            `;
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
                        `Could not count members for team ${teamId}:`,
                        error.message
                    );
                }

                return {
                    team,
                    memberCount
                };
            })
        );

        teamStats.sort(
            (a, b) => b.memberCount - a.memberCount
        );

        container.innerHTML = teamStats.map((item, index) => {
            const team = item.team;

            return `
                <tr>

                    <td>
                        ${getLeaderboardRankBadge(index)}
                    </td>

                    <td>
                        <strong>
                            ${escapeHTML(
                getValue(team, "teamName", "TeamName") ||
                "Team"
            )}
                        </strong>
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

                    <td>
                        <strong>${item.memberCount}</strong>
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
                <td colspan="5">
                    ${escapeHTML(error.message)}
                </td>
            </tr>
        `;

        showMessage("leaderboard-status", error.message, false);
    }
}


// ==========================================
// DASHBOARD STATISTICS
// ==========================================

async function loadDashboard() {
    try {
        const result = await apiRequest(
            `${API_BASE}/Dashboard/summary`
        );

        const statistics = result.statistics || result.data || result;

        const totalUsers = getNumber(
            statistics,
            "totalUsers",
            "TotalUsers"
        );

        const totalHackathons = getNumber(
            statistics,
            "totalHackathons",
            "TotalHackathons"
        );

        const totalTeams = getNumber(
            statistics,
            "totalTeams",
            "TotalTeams"
        );

        const totalParticipants = getNumber(
            statistics,
            "totalParticipants",
            "TotalParticipants"
        );

        const totalRegistrations = getNumber(
            statistics,
            "totalRegistrations",
            "TotalRegistrations"
        );

        if (getElement("totalUsers")) {
            getElement("totalUsers").textContent = totalUsers;
        }

        if (getElement("totalHackathons")) {
            getElement("totalHackathons").textContent =
                totalHackathons;
        }

        if (getElement("totalTeams")) {
            getElement("totalTeams").textContent = totalTeams;
        }

        if (getElement("totalParticipants")) {
            getElement("totalParticipants").textContent =
                totalParticipants;
        }

        if (getElement("totalRegistrations")) {
            getElement("totalRegistrations").textContent =
                totalRegistrations;
        }

        updateAnalytics({
            totalUsers,
            totalHackathons,
            totalTeams,
            totalParticipants,
            totalRegistrations
        });

        showMessage(
            "dashboard-status",
            result.message || "Dashboard statistics retrieved successfully!"
        );

    } catch (error) {
        showMessage("dashboard-status", error.message, false);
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
                <strong>Platform Users:</strong>
                ${totalUsers}
            </div>

            <div class="insight-item">
                <strong>Available Hackathons:</strong>
                ${totalHackathons}
            </div>

            <div class="insight-item">
                <strong>Created Teams:</strong>
                ${totalTeams}
            </div>

            <div class="insight-item">
                <strong>Total Participants:</strong>
                ${totalParticipants}
            </div>

            <div class="insight-item">
                <strong>Hackathon Registrations:</strong>
                ${totalRegistrations}
            </div>
        `;
    }
}


// ==========================================
// PROFILE
// ==========================================

async function loadUserProfile() {
    const userId = getUserId();

    if (!userId) return;

    try {
        const result = await apiRequest(
            `${API_BASE}/UserProfile/${userId}`
        );

        const profile = result.profile || result.data || result;

        if (getElement("profile-name")) {
            getElement("profile-name").value =
                getValue(profile, "fullName", "FullName") || "";
        }

        if (getElement("profile-email")) {
            getElement("profile-email").value =
                getValue(profile, "email", "Email") || "";
        }

        if (getElement("profile-role")) {
            getElement("profile-role").value =
                getValue(profile, "role", "Role") || "Participant";
        }

        const skillsContainer = getElement("profile-skills");

        if (skillsContainer) {
            const skills = getArray(
                getValue(profile, "skills", "Skills"),
                ["data", "items"]
            );

            if (skills.length) {
                skillsContainer.innerHTML = skills.map(skill => `
                    <div class="profile-skill-item">

                        <strong>
                            ${escapeHTML(
                    getValue(skill, "skillName", "SkillName") ||
                    "Skill"
                )}
                        </strong>

                        ${getSkillBadge(
                    getValue(skill, "skillLevel", "SkillLevel")
                )}

                    </div>
                `).join("");
            } else {
                skillsContainer.innerHTML =
                    "<p>No skills added yet.</p>";
            }
        }

        const teamsContainer = getElement("profile-teams");

        if (teamsContainer) {
            const teams = getArray(
                getValue(profile, "teams", "Teams"),
                ["data", "items"]
            );

            teamsContainer.innerHTML = teams.length
                ? teams.map(team => `
                    <div class="profile-team-item">
                        <strong>
                            ${escapeHTML(
                    getValue(team, "teamName", "TeamName") ||
                    "Team"
                )}
                        </strong>
                    </div>
                `).join("")
                : "<p>You have not joined any teams yet.</p>";
        }

        const registrationsContainer =
            getElement("profile-registrations");

        if (registrationsContainer) {
            const registrations = getArray(
                getValue(
                    profile,
                    "registrations",
                    "Registrations"
                ),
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
        showMessage("profile-status", error.message, false);
    }
}


// ==========================================
// UPDATE PROFILE
// ==========================================

async function updateUserProfile(event) {
    event.preventDefault();

    const userId = getUserId();

    if (!userId) {
        showMessage(
            "profile-status",
            "Please login first.",
            false
        );
        return;
    }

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
            {
                fullName,
                email
            }
        );

        localStorage.setItem("hackForgeUserName", fullName);
        localStorage.setItem("hackForgeUserEmail", email);

        showMessage(
            "profile-status",
            result.message || "Profile updated successfully!"
        );

        await loadUserProfile();

    } catch (error) {
        showMessage("profile-status", error.message, false);
    }
}
// ==========================================
// NOTIFICATIONS
// ==========================================

async function loadNotifications() {
    const container = getElement("notification-container");
    const userId = getUserId();

    if (!container) return;

    if (!userId) {
        container.innerHTML = `
            <div class="feature-card">
                <p>Please login to view your notifications.</p>
            </div>
        `;
        return;
    }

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

        const unreadNotifications = notifications.filter(notification => {
            const isRead = getValue(
                notification,
                "isRead",
                "IsRead",
                "read",
                "Read"
            );

            return isRead === false || isRead === 0;
        });

        if (unreadElement) {
            unreadElement.textContent = unreadNotifications.length;
        }

        if (!notifications.length) {
            container.innerHTML = `
                <div class="feature-card">
                    <h3>🎉 All Caught Up!</h3>
                    <p>You don't have any notifications yet.</p>
                </div>
            `;

            showMessage(
                "notification-status",
                "No notifications available."
            );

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

                        <h3>🔔 Notification</h3>

                        ${getStatusBadge(
                isRead ? "Read" : "Unread"
            )}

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
                            class="delete-notification btn btn-outline"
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


// ==========================================
// MARK NOTIFICATION AS READ
// ==========================================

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


// ==========================================
// DELETE NOTIFICATION
// ==========================================

async function deleteNotification(notificationId) {
    const confirmed = confirm(
        "Are you sure you want to delete this notification?"
    );

    if (!confirmed) return;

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
// ADMIN AUTHORIZATION HELPERS
// ==========================================

function isAdminUser() {
    const role = localStorage.getItem("hackForgeUserRole");

    return String(role || "").toLowerCase() === "admin";
}


function updateAdminNavigation() {
    const adminLink = getElement("admin-nav-link");
    const adminPanel = getElement("admin-panel");

    const showAdmin = isAdminUser();

    if (adminLink) {
        adminLink.hidden = !showAdmin;
    }

    if (adminPanel) {
        adminPanel.hidden = !showAdmin;
    }
}


// ==========================================
// ADMIN DASHBOARD
// ==========================================

async function loadAdminPanel() {
    const status = getElement("admin-status");

    if (!isAdminUser()) {
        updateAdminNavigation();

        if (status) {
            status.textContent =
                "Access denied. Please login with an Admin account.";
        }

        return;
    }

    const token = sessionStorage.getItem("hackForgeToken");

    if (!token) {
        if (status) {
            status.textContent =
                "Your login session has expired. Please login again.";
        }

        return;
    }

    if (status) {
        status.textContent = "Loading secure admin information...";
    }

    try {
        const results = await Promise.all([
            apiRequest(`${API_BASE}/Admin/dashboard`),
            apiRequest(`${API_BASE}/Admin/users`),
            apiRequest(`${API_BASE}/Admin/hackathons`),
            apiRequest(`${API_BASE}/Admin/teams`)
        ]);

        const dashboard = results[0].statistics || results[0];

        const users = getArray(results[1], [
            "users",
            "Users",
            "data"
        ]);

        const hackathons = getArray(results[2], [
            "hackathons",
            "Hackathons",
            "data"
        ]);

        const teams = getArray(results[3], [
            "teams",
            "Teams",
            "data"
        ]);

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
            getNumber(
                dashboard,
                "totalRegistrations",
                "TotalRegistrations"
            )
        );

        renderAdminUsers(users);
        renderAdminHackathons(hackathons);
        renderAdminTeams(teams);

        if (status) {
            status.textContent =
                "Admin data loaded successfully. You are viewing the secure administration panel.";
            status.style.color = "#36d399";
        }

    } catch (error) {
        if (status) {
            status.textContent =
                `Unable to load admin data: ${error.message}`;
            status.style.color = "#ff6b6b";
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


// ==========================================
// ADMIN - USERS TABLE
// ==========================================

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
                    </tr>
                </thead>

                <tbody>
                    ${users.map(user => `
                        <tr>

                            <td>
                                ${escapeHTML(getValue(user, "id", "Id"))}
                            </td>

                            <td>
                                ${escapeHTML(
        getValue(user, "fullName", "FullName")
    )}
                            </td>

                            <td>
                                ${escapeHTML(
        getValue(user, "email", "Email")
    )}
                            </td>

                            <td>
                                ${getStatusBadge(
        getValue(user, "role", "Role") ||
        "Participant"
    )}
                            </td>

                            <td>
                                ${escapeHTML(
        getValue(user, "createdAt", "CreatedAt")
            ? new Date(
                getValue(user, "createdAt", "CreatedAt")
            ).toLocaleDateString()
            : "N/A"
    )}
                            </td>

                        </tr>
                    `).join("")}
                </tbody>

            </table>

        </div>
    `;
}


// ==========================================
// ADMIN - HACKATHONS TABLE
// ==========================================

function renderAdminHackathons(hackathons) {
    const container = getElement("admin-hackathons-table");

    if (!container) return;

    if (!hackathons.length) {
        container.innerHTML = "<p>No hackathons found.</p>";
        return;
    }

    container.innerHTML = `
        <div class="hf-admin-table-wrap">

            <table class="hf-admin-table">

                <thead>
                    <tr>
                        <th>ID</th>
                        <th>Title</th>
                        <th>Location</th>
                        <th>Mode</th>
                        <th>Status</th>
                    </tr>
                </thead>

                <tbody>
                    ${hackathons.map(hackathon => `
                        <tr>

                            <td>
                                ${escapeHTML(
        getValue(hackathon, "id", "Id")
    )}
                            </td>

                            <td>
                                ${escapeHTML(
        getValue(
            hackathon,
            "title",
            "Title"
        ) || "Hackathon"
    )}
                            </td>

                            <td>
                                ${escapeHTML(
        getValue(
            hackathon,
            "location",
            "Location"
        ) || "N/A"
    )}
                            </td>

                            <td>
                                ${escapeHTML(
        getValue(
            hackathon,
            "mode",
            "Mode"
        ) || "N/A"
    )}
                            </td>

                            <td>
                                ${getStatusBadge(
        getValue(
            hackathon,
            "status",
            "Status"
        ) || "Upcoming"
    )}
                            </td>

                        </tr>
                    `).join("")}
                </tbody>

            </table>

        </div>
    `;
}


// ==========================================
// ADMIN - TEAMS TABLE
// ==========================================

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
                    </tr>
                </thead>

                <tbody>
                    ${teams.map(team => `
                        <tr>

                            <td>
                                ${escapeHTML(getValue(team, "id", "Id"))}
                            </td>

                            <td>
                                ${escapeHTML(
        getValue(team, "teamName", "TeamName")
    )}
                            </td>

                            <td>
                                ${escapeHTML(
        getValue(
            team,
            "hackathonId",
            "HackathonId"
        )
    )}
                            </td>

                            <td>
                                ${escapeHTML(
        getValue(
            team,
            "leaderId",
            "LeaderId"
        )
    )}
                            </td>

                            <td>
                                ${escapeHTML(
        getValue(team, "createdAt", "CreatedAt")
            ? new Date(
                getValue(team, "createdAt", "CreatedAt")
            ).toLocaleDateString()
            : "N/A"
    )}
                            </td>

                        </tr>
                    `).join("")}
                </tbody>

            </table>

        </div>
    `;
}
// ==========================================
// EVENT LISTENERS
// ==========================================

function setupEventListeners() {

    // REGISTER FORM
    const registerForm = getElement("register-form");

    if (registerForm) {
        registerForm.addEventListener("submit", registerUser);
    }

    // LOGIN FORM
    const loginForm = getElement("login-form");

    if (loginForm) {
        loginForm.addEventListener("submit", loginUser);
    }

    // CREATE TEAM FORM
    const createTeamForm = getElement("create-team-form");

    if (createTeamForm) {
        createTeamForm.addEventListener("submit", createTeam);
    }

    // PROFILE FORM
    const profileForm = getElement("profile-form");

    if (profileForm) {
        profileForm.addEventListener("submit", updateUserProfile);
    }

    // REFRESH HACKATHONS
    getElement("refresh-hackathons")?.addEventListener(
        "click",
        loadHackathons
    );

    // REFRESH TEAMS
    getElement("refresh-teams")?.addEventListener(
        "click",
        loadTeams
    );

    // REFRESH LEADERBOARD
    getElement("refresh-leaderboard")?.addEventListener(
        "click",
        loadLeaderboard
    );

    // REFRESH DASHBOARD
    getElement("refresh-dashboard")?.addEventListener(
        "click",
        loadDashboard
    );

    // REFRESH PROFILE
    getElement("refresh-profile")?.addEventListener(
        "click",
        loadUserProfile
    );

    // REFRESH NOTIFICATIONS
    getElement("refresh-notifications")?.addEventListener(
        "click",
        loadNotifications
    );

    // REFRESH ADMIN PANEL
    getElement("refresh-admin")?.addEventListener(
        "click",
        loadAdminPanel
    );

    // FIND TEAMMATES
    getElement("find-recommendations")?.addEventListener(
        "click",
        loadTeamRecommendations
    );

    // HACKATHON REGISTRATION BUTTONS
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

    // JOIN TEAM AND VIEW MEMBERS
    getElement("available-teams")?.addEventListener(
        "click",
        event => {
            const joinButton = event.target.closest(".join-team-btn");

            if (joinButton) {
                joinTeam(joinButton.dataset.teamId);
                return;
            }

            const membersButton = event.target.closest(
                ".view-team-members-btn"
            );

            if (membersButton) {
                loadTeamMembers(membersButton.dataset.teamId);
            }
        }
    );

    // NOTIFICATION ACTIONS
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

    // ADMIN NAVIGATION
    getElement("admin-nav-link")?.addEventListener(
        "click",
        () => {
            if (isAdminUser()) {
                loadAdminPanel();
            }
        }
    );
}


// ==========================================
// LOGIN SESSION RESTORATION
// ==========================================

function restoreLoginSession() {
    const userId = getUserId();
    const token = sessionStorage.getItem("hackForgeToken");

    if (!userId || !token) {
        updateAdminNavigation();
        return false;
    }

    updateAdminNavigation();

    return true;
}


// ==========================================
// INITIAL PAGE LOAD
// ==========================================

async function initializeHackForge() {

    console.log("🚀 HackForge frontend initialized.");

    setupEventListeners();

    const loggedIn = restoreLoginSession();

    // Public platform information
    await Promise.allSettled([
        loadHackathons(),
        loadDashboard(),
        loadTeams(),
        loadLeaderboard()
    ]);

    // User-specific information
    if (loggedIn) {
        await Promise.allSettled([
            loadUserProfile(),
            loadNotifications()
        ]);

        if (isAdminUser()) {
            await loadAdminPanel();
        }
    }

    console.log("✅ HackForge loading completed.");
}


// ==========================================
// START APPLICATION
// ==========================================

if (document.readyState === "loading") {
    document.addEventListener(
        "DOMContentLoaded",
        initializeHackForge
    );
} else {
    initializeHackForge();
}