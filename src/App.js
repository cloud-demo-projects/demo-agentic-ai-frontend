import { useCallback, useState } from "react";
import "bootstrap/dist/css/bootstrap.min.css";
import "bootstrap-icons/font/bootstrap-icons.css";
import UserPicker from "./components/UserPicker";
import Glucose from "./components/Glucose";
import Trends from "./components/Trends";
import FoodDashboard from "./components/FoodDashboard";
import Dashboard from "./components/Dashboard";
import MealPlanner from "./components/MealPlanner";
import { MealForm } from "./components/MealForm";
import "./App.css";

const pages = ["Overview", "Foods", "Trends", "Glucose", "Meal Ideas"];

export default function App() {
  const [user, setUser] = useState(null);
  const [page, setPage] = useState("Overview");
  const [journal, setJournal] = useState({});

  const [showProfile, setShowProfile] = useState(false);
  const [logging, setLogging] = useState(false);
  const [linkedMeal, setLinkedMeal] = useState(null);

  const selectProfile = useCallback(profile => {
    setLogging(false);
    setUser(profile);
  }, []);

  function startProfile() {
    setShowProfile(true);
    document.getElementById("profile-name")?.focus();
  }

  function logMeal() {
    setLogging(true);
  }

  function navigate(name) {
    setLinkedMeal(null);
    setPage(name);
  }

  function showReadings(entry) {
    setLinkedMeal({ mealId: entry.mealId, userId: user.id, type: entry.type, meal: entry.meal });
    setPage("Glucose");
  }

  const meal = user && linkedMeal?.userId === user.id ? linkedMeal : null;

  function record(entry) {
    setJournal(prev => ({ ...prev, [user.id]: [entry, ...(prev[user.id] || [])] }));
    navigate("Overview");
  }

  return <>
    <header className="top">
      <div className="frame toolbar">
        <div className="brand"><span><i className="bi bi-leaf-fill" /></span>Meal Coach</div>
        <nav aria-label="Main">
          {pages.map(name => <button key={name} aria-current={page === name ? "page" : undefined}
            onClick={() => navigate(name)}>{name}</button>)}
        </nav>
        <UserPicker selected={user} showForm={showProfile} setShowForm={setShowProfile}
          onSelect={selectProfile} />
      </div>
    </header>
    <main className="frame" key={user?.id || "guest"}>
      {page === "Glucose" ? <Glucose key={meal?.mealId || "all"} user={user} meal={meal}
        onAll={() => navigate("Glucose")} onLog={logMeal} /> :
        page === "Trends" ? <Trends user={user} onLog={logMeal} /> :
        page === "Foods" ? <FoodDashboard user={user} onLog={logMeal} /> :
        page === "Meal Ideas" ? <MealPlanner user={user} onLog={logMeal} /> :
        <Dashboard user={user} entries={journal[user?.id] || []} onLog={logMeal}
          onStart={startProfile} onIdeas={() => navigate("Meal Ideas")} onReadings={showReadings} />}
      {!user && page !== "Overview" &&
        <button className="action" onClick={startProfile}>Set up a profile</button>}
      {logging && user && <MealForm user={user} onSave={record} close={() => setLogging(false)} />}
    </main>
  </>;
}
