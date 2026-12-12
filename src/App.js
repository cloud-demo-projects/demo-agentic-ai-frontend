import { useState } from "react";
import "bootstrap/dist/css/bootstrap.min.css";
import "bootstrap-icons/font/bootstrap-icons.css";
import UserPicker from "./components/UserPicker";
import Glucose from "./components/Glucose";
import Trends from "./components/Trends";
import FoodDashboard from "./components/FoodDashboard";
import Dashboard from "./components/Dashboard";
import MealPlanner from "./components/MealPlanner";
import "./App.css";

const pages = ["Overview", "Foods", "Trends", "Glucose", "Meal Ideas"];

export default function App() {
  const [user, setUser] = useState(null);
  const [page, setPage] = useState("Overview");
  const [journal, setJournal] = useState({});

  const [linkedMeal, setLinkedMeal] = useState(null);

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
    setPage("Overview");
  }

  return <>
    <header className="top">
      <div className="frame toolbar">
        <div className="brand"><span><i className="bi bi-leaf-fill" /></span>Meal Coach</div>
        <nav aria-label="Main">
          {pages.map(name => <button key={name} aria-current={page === name ? "page" : undefined}
            onClick={() => navigate(name)}>{name}</button>)}
        </nav>
        <UserPicker selected={user} onSelect={setUser} />
      </div>
    </header>
    <main className="frame" key={user?.id || "guest"}>
      {page === "Glucose" ? <Glucose key={meal?.mealId || "all"} user={user} meal={meal}
        onAll={() => navigate("Glucose")} onOverview={() => navigate("Overview")} /> :
        page === "Trends" ? <Trends user={user} onOverview={() => setPage("Overview")} /> :
        page === "Foods" ? <FoodDashboard user={user} onOverview={() => setPage("Overview")} /> : page === "Meal Ideas" ? <MealPlanner user={user} /> : <Dashboard user={user} entries={journal[user?.id] || []} onSave={record} onReadings={showReadings} />}
    </main>
  </>;
}
