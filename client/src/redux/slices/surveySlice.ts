import { PayloadAction, createSlice } from "@reduxjs/toolkit";
import { SurveyProps } from "../../utils/types";

const initialState: {
  surveys: SurveyProps[];
  // Which project the surveys list belongs to.
  surveysProjectId: string | null;
} = {
  surveys: [],
  surveysProjectId: null,
};

export const surveySlice = createSlice({
  name: "surveys",
  initialState,
  reducers: {
    setSurveys: (
      state,
      action: PayloadAction<{ projectId: string; surveys: SurveyProps[] }>
    ) => {
      state.surveys = action.payload.surveys;
      state.surveysProjectId = action.payload.projectId;
    },
    addSurvey: (state, action: PayloadAction<SurveyProps>) => {
      state.surveys = [...state.surveys, action.payload];
    },
  },
});

export const { setSurveys, addSurvey } = surveySlice.actions;

export default surveySlice.reducer;
