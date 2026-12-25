-- Drop module-owned MySQL tables
SET FOREIGN_KEY_CHECKS = 0;
DROP TABLE IF EXISTS `surveys`;
DROP TABLE IF EXISTS `survey_responses`;
DROP TABLE IF EXISTS `survey_question_bank`;
SET FOREIGN_KEY_CHECKS = 1;
