import React from "react";
import ReactDOM from "react-dom/client";
import { BrowserRouter } from "react-router-dom";
import { Provider } from "react-redux";
import { store } from "./app/store";
import { App } from "./App";
import { SmoothScroll } from "./components/SmoothScroll";
import "./styles.css";
import "react-toastify/dist/ReactToastify.css";

ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <Provider store={store}>
      <BrowserRouter>
        <SmoothScroll />
        <App />
      </BrowserRouter>
    </Provider>
  </React.StrictMode>,
);
