const Task = require("../models/Task");
const Message = require("../models/Message");
const Survey = require("../models/Survey");
const SurveyAnswer = require("../models/SurveyAnswer");
const logger = require("../utils/logger");
const {
  assertProjectMember,
  respondError,
} = require("../utils/projectAccess");

const getProjectAnalytics = async (req, res) => {
  try {
    const project = await assertProjectMember(
      req.params.projectId,
      req.user._id
    );
    const projectId = project._id;

    const tasks = await Task.find({ projectId }).select("status").lean();

    const tasksByStatus = {};
    let completedTasks = 0;

    tasks.forEach((task) => {
      const status = task.status || "backlog";
      tasksByStatus[status] = (tasksByStatus[status] || 0) + 1;
      if (status === "done") completedTasks++;
    });

    // Aggregate by day instead of loading every message document
    const messageDayAgg = await Message.aggregate([
      { $match: { projectId } },
      {
        $group: {
          _id: {
            $dateToString: { format: "%Y-%m-%d", date: "$createdAt" },
          },
          count: { $sum: 1 },
        },
      },
    ]);

    const messagesByDay = {};
    let totalMessages = 0;
    for (const row of messageDayAgg) {
      messagesByDay[row._id] = row.count;
      totalMessages += row.count;
    }

    const mostActiveDay =
      Object.entries(messagesByDay).sort(([, a], [, b]) => b - a)[0]?.[0] ||
      null;

    const surveys = await Survey.find({ projectId }).lean();
    const totalSurveys = surveys.length;
    const openSurveys = surveys.filter((s) => s.open).length;
    const closedSurveys = totalSurveys - openSurveys;
    const totalMembers = project.members?.length || 1;

    let totalSurveyAnswers = 0;
    const surveyBreakdown = [];

    for (const survey of surveys) {
      const answers = await SurveyAnswer.find({ surveyId: survey._id }).lean();
      totalSurveyAnswers += answers.length;

      const uniqueRespondents = new Set(
        answers.map((a) => String(a.userId))
      ).size;

      const choiceCounts = {};
      for (const choice of survey.choices || []) {
        choiceCounts[String(choice._id)] = {
          text: choice.text,
          count: 0,
        };
      }
      for (const answer of answers) {
        const key = String(answer.choiceId);
        if (!choiceCounts[key]) {
          choiceCounts[key] = { text: "Unknown", count: 0 };
        }
        choiceCounts[key].count += 1;
      }

      const participation =
        totalMembers > 0
          ? Math.min(Math.round((uniqueRespondents / totalMembers) * 100), 100)
          : 0;

      surveyBreakdown.push({
        _id: survey._id,
        title: survey.title,
        open: survey.open,
        responseCount: answers.length,
        uniqueRespondents,
        participation,
        choices: Object.values(choiceCounts),
        createdAt: survey.createdAt,
      });
    }

    surveyBreakdown.sort(
      (a, b) => new Date(b.createdAt) - new Date(a.createdAt)
    );

    const surveyParticipationRate =
      totalSurveys > 0
        ? Math.min(
            Math.round(
              (totalSurveyAnswers / (totalSurveys * totalMembers)) * 100
            ),
            100
          )
        : 0;

    const avgResponsesPerSurvey =
      totalSurveys > 0
        ? Math.round((totalSurveyAnswers / totalSurveys) * 10) / 10
        : 0;

    const openTasks = tasks.length - completedTasks;
    const completionRate =
      tasks.length > 0
        ? Math.round((completedTasks / tasks.length) * 100)
        : 0;

    return res.status(200).json({
      totalTasks: tasks.length,
      completedTasks,
      openTasks,
      completionRate,
      tasksByStatus,
      totalMessages,
      messagesByDay,
      mostActiveDay,
      totalSurveys,
      openSurveys,
      closedSurveys,
      totalSurveyAnswers,
      avgResponsesPerSurvey,
      surveyParticipationRate,
      surveyBreakdown,
      totalMembers,
    });
  } catch (err) {
    return respondError(
      res,
      err,
      "An error occurred while fetching project analytics.",
      logger
    );
  }
};

module.exports = {
  getProjectAnalytics,
};
