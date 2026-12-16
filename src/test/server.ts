import { http, HttpResponse } from "msw";
import { setupServer } from "msw/node";

import { makeQuery } from "./fixtures";

export const API = "http://localhost:3000/backend";

export const handlers = [http.post(`${API}/comparisons/search`, () => HttpResponse.json(makeQuery(), { status: 201 }))];

export const server = setupServer(...handlers);
